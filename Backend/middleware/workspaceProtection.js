
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { promisify } = require("util");

const user = require("../schemas/userSchema");

const scrypt = promisify(crypto.scrypt);

// ---------------------------------------------
// CONFIGURATION
// ---------------------------------------------

const UNLOCK_TTL_SECONDS = 15 * 60;

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const TOKEN_ISSUER = "optipixel";
const TOKEN_AUDIENCE = "optipixel-workspace";
const TOKEN_TYPE = "workspace_unlock";

// ---------------------------------------------
// SIGNING SECRET
// ---------------------------------------------

const getSigningSecret = () => {
  const baseSecret = process.env.ACCESS_TOKEN_SECRET;

  if (
    typeof baseSecret !== "string" ||
    baseSecret.length < 32
  ) {
    throw new Error(
      "ACCESS_TOKEN_SECRET must be configured with at least 32 characters."
    );
  }

  return crypto
    .createHmac("sha256", baseSecret)
    .update("optipixel:workspace-unlock:v1")
    .digest("hex");
};

// ---------------------------------------------
// WORKSPACE COOKIE NAME
// ---------------------------------------------

const getCookieName = (workspaceId) => {
  return `op_ws_unlock_${String(workspaceId)}`;
};

// ---------------------------------------------
// COOKIE CONFIGURATION
// ---------------------------------------------

const getCookieOptions = (maxAge) => {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
};

// ---------------------------------------------
// GET CURRENT USER UNLOCK VERSION
// ---------------------------------------------

const getUserUnlockVersion = async (userId) => {
  const currentUser = await user
    .findById(userId)
    .select("workspaceUnlockVersion")
    .lean();

  if (!currentUser) {
    throw new Error("User not found.");
  }

  const version = currentUser.workspaceUnlockVersion ?? 0;

  if (
    !Number.isSafeInteger(version) ||
    version < 0
  ) {
    throw new Error("Invalid workspace unlock version.");
  }

  return version;
};

// ---------------------------------------------
// PASSWORD VALIDATION
// ---------------------------------------------

const validateWorkspacePassword = (password) => {
  if (
    typeof password !== "string" ||
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    const error = new Error(
      `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`
    );

    error.statusCode = 400;
    throw error;
  }
};

// ---------------------------------------------
// HASH WORKSPACE PASSWORD
// ---------------------------------------------

const hashWorkspacePassword = async (password) => {
  validateWorkspacePassword(password);

  const salt = crypto.randomBytes(16).toString("hex");

  const derivedKey = await scrypt(password, salt, 64);

  return `scrypt$${salt}$${derivedKey.toString("hex")}`;
};

// ---------------------------------------------
// VERIFY WORKSPACE PASSWORD
// ---------------------------------------------

const verifyWorkspacePassword = async (password, storedHash) => {
  if (
    typeof password !== "string" ||
    password.length > PASSWORD_MAX_LENGTH ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  const parts = storedHash.split("$");

  if (parts.length !== 3) {
    return false;
  }

  const [algorithm, salt, expectedHex] = parts;

  if (
    algorithm !== "scrypt" ||
    !/^[a-f0-9]{32}$/i.test(salt) ||
    !/^[a-f0-9]{128}$/i.test(expectedHex)
  ) {
    return false;
  }

  try {
    const actual = await scrypt(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");

    return (
      actual.length === expected.length &&
      crypto.timingSafeEqual(actual, expected)
    );
  } catch (error) {
    console.error(
      "Workspace password verification error:",
      error.message
    );

    return false;
  }
};

// ---------------------------------------------
// ISSUE WORKSPACE UNLOCK TOKEN
// ---------------------------------------------

const issueWorkspaceUnlock = async (
  res,
  workspace,
  userId
) => {
  // Read the current version directly from the database.
  const unlockVersion = await getUserUnlockVersion(userId);

  const passwordChangedAt = workspace.passwordChangedAt
    ? new Date(workspace.passwordChangedAt).getTime()
    : 0;

  const token = jwt.sign(
    {
      sub: String(userId),
      wid: String(workspace._id),
      pca: passwordChangedAt,
      uv: unlockVersion,
      typ: TOKEN_TYPE,
    },
    getSigningSecret(),
    {
      expiresIn: UNLOCK_TTL_SECONDS,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      algorithm: "HS256",
    }
  );

  res.cookie(
    getCookieName(workspace._id),
    token,
    getCookieOptions(UNLOCK_TTL_SECONDS * 1000)
  );
};

// ---------------------------------------------
// CLEAR WORKSPACE UNLOCK COOKIE
// ---------------------------------------------

const clearWorkspaceUnlock = (res, workspaceId) => {
  res.clearCookie(
    getCookieName(workspaceId),
    getCookieOptions()
  );
};

// ---------------------------------------------
// CHECK WORKSPACE UNLOCK STATUS
// ---------------------------------------------

const hasWorkspaceUnlock = async (
  req,
  workspace,
  userId
) => {
  if (!workspace?.isLocked) {
    return true;
  }

  const token = req.cookies?.[getCookieName(workspace._id)];

  if (!token) {
    return false;
  }

  try {
    const payload = jwt.verify(
      token,
      getSigningSecret(),
      {
        issuer: TOKEN_ISSUER,
        audience: TOKEN_AUDIENCE,
        algorithms: ["HS256"],
      }
    );

    const currentPasswordChangedAt = workspace.passwordChangedAt
      ? new Date(workspace.passwordChangedAt).getTime()
      : 0;

    // Verify token ownership and workspace identity first.
    if (
      payload.typ !== TOKEN_TYPE ||
      payload.sub !== String(userId) ||
      payload.wid !== String(workspace._id) ||
      payload.pca !== currentPasswordChangedAt ||
      !Number.isSafeInteger(payload.uv) ||
      payload.uv < 0
    ) {
      return false;
    }

    // Compare against the latest database version.
    // Logout increments this value and invalidates old tokens.
    const currentUnlockVersion =
      await getUserUnlockVersion(userId);

    return payload.uv === currentUnlockVersion;
  } catch (error) {
    console.error(
      "Workspace unlock verification failed:",
      error.message
    );

    // Fail closed if verification or database access fails.
    return false;
  }
};

// ---------------------------------------------
// REQUIRE WORKSPACE UNLOCK
// ---------------------------------------------

const requireWorkspaceUnlock = async (
  req,
  res,
  workspace,
  userId
) => {
  const isUnlocked = await hasWorkspaceUnlock(
    req,
    workspace,
    userId
  );

  if (isUnlocked) {
    return true;
  }

  res.status(423).json({
    success: false,
    code: "WORKSPACE_LOCKED",
    message:
      "This workspace is protected. Enter its password to continue.",
  });

  return false;
};

// ---------------------------------------------
// EXPORTS
// ---------------------------------------------

module.exports = {
  UNLOCK_TTL_SECONDS,

  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,

  MAX_FAILED_ATTEMPTS,
  LOCKOUT_MINUTES,

  hashWorkspacePassword,
  verifyWorkspacePassword,

  issueWorkspaceUnlock,
  clearWorkspaceUnlock,

  hasWorkspaceUnlock,
  requireWorkspaceUnlock,
};
