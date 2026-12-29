
const express = require("express");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const user = require("../schemas/userSchema");
const WS = require("../schemas/workspaceSchema");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const { OAuth2Client } = require("google-auth-library");
const { StatusCodes } = require("http-status-codes");
const authenticateToken = require("../middleware/authenticateToken");

const router = express.Router();

router.use(express.json());
router.use(cookieParser());

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

// ---------------------------------------------
// SHARED AUTH HELPERS
// ---------------------------------------------

// Keep cookie options consistent when setting and clearing cookies.
const getAuthCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
    maxAge: 24 * 60 * 60 * 1000,
  };
};

const issueAuthCookie = (res, userId) => {
  if (!process.env.ACCESS_TOKEN_SECRET) {
    throw new Error("ACCESS_TOKEN_SECRET is missing");
  }

  const accessToken = jwt.sign(
    { id: userId },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "1d" }
  );

  res.cookie(
    "accessToken",
    accessToken,
    getAuthCookieOptions()
  );
};

const verifyGoogleCredential = async (credential) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    throw new Error("GOOGLE_CLIENT_ID is missing");
  }

  if (!credential) {
    throw new Error("Google credential is missing");
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();

  if (
    !payload ||
    !payload.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    throw new Error("Google account could not be verified");
  }

  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: payload.name || "",
    firstName: payload.given_name || "",
    lastName: payload.family_name || "",
  };
};

const createGoogleUsername = async (email) => {
  const baseUsername = email
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20) || "user";

  let username = baseUsername;

  while (await user.exists({ username })) {
    username = `${baseUsername}_${crypto
      .randomBytes(3)
      .toString("hex")}`;
  }

  return username;
};

// ---------------------------------------------
// LOCAL LOGIN
// ---------------------------------------------

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const u = await user.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!u) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Incorrect email or password",
      });
    }

    if (!u.verified) {
      return res.status(StatusCodes.FORBIDDEN).json({
        success: false,
        message: "Email is not verified",
      });
    }

    if (!u.password) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message:
          "This account uses Google sign-in. Please continue with Google.",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      u.password
    );

    if (!passwordMatch) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Incorrect email or password",
      });
    }

    issueAuthCookie(res, u._id);

    return res.status(StatusCodes.OK).json({
      success: true,
      message: "Authentication successful",
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Something went wrong during login",
    });
  }
});

// ---------------------------------------------
// LOCAL SIGNUP
// ---------------------------------------------

router.post("/signup", async (req, res) => {
  try {
    const {
      username,
      firstName,
      lastName,
      email,
      password,
    } = req.body;

    if (
      !username?.trim() ||
      !firstName?.trim() ||
      !lastName?.trim() ||
      !email?.trim() ||
      !password
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "All fields are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    if (password.length < 8) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Password must be at least 8 characters",
      });
    }

    const existingUser = await user.findOne({
      $or: [
        { email: normalizedEmail },
        { username: normalizedUsername },
      ],
    });

    if (existingUser) {
      const duplicateField =
        existingUser.email === normalizedEmail
          ? "email"
          : "username";

      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          duplicateField === "email"
            ? "Email already registered. Please login instead."
            : "Username already exists. Please choose another username.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new user({
      username: normalizedUsername,
      name: `${firstName.trim()} ${lastName.trim()}`,
      email: normalizedEmail,
      password: hashedPassword,
      authProvider: "local",
      verified: true,
      img_count: 0,
      recent: [],
    });

    await newUser.save();

    return res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Account created successfully. Please login.",
    });
  } catch (error) {
    console.error("Signup error:", error);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];

      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          field === "username"
            ? "Username already exists"
            : "Email already registered. Please login instead.",
      });
    }

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Something went wrong during registration",
    });
  }
});

// ---------------------------------------------
// GOOGLE LOGIN / SIGNUP
// ---------------------------------------------

router.post("/auth/google", async (req, res) => {
  try {
    const { credential } = req.body;

    const googleAccount = await verifyGoogleCredential(
      credential
    );

    let existingUser = await user.findOne({
      googleId: googleAccount.googleId,
    });

    if (existingUser) {
      if (!existingUser.verified) {
        return res.status(StatusCodes.FORBIDDEN).json({
          success: false,
          message: "This account is not verified",
        });
      }

      issueAuthCookie(res, existingUser._id);

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Google authentication successful",
      });
    }

    existingUser = await user.findOne({
      email: googleAccount.email,
    });

    if (existingUser) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "An account already exists with this email. Please login using your password first.",
      });
    }

    const username = await createGoogleUsername(
      googleAccount.email
    );

    const accountName =
      googleAccount.name ||
      `${googleAccount.firstName} ${googleAccount.lastName}`.trim() ||
      googleAccount.email.split("@")[0];

    const newUser = new user({
      username,
      name: accountName,
      email: googleAccount.email,
      googleId: googleAccount.googleId,
      authProvider: "google",
      verified: true,
      img_count: 0,
      recent: [],
    });

    await newUser.save();

    issueAuthCookie(res, newUser._id);

    return res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Google account created successfully",
    });
  } catch (error) {
    console.error("Google authentication error:", error);

    if (error.code === 11000) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "Account already exists. Please try signing in again.",
      });
    }

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Google authentication failed. Please try again.",
    });
  }
});

// ---------------------------------------------
// UPDATE USER
// ---------------------------------------------

router.patch("/update", authenticateToken, async (req, res) => {
  try {
    const { username, firstName, lastName } = req.body;

    const updatedUser = await user.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          username,
          name: `${firstName} ${lastName}`,
          lastModified: Date.now(),
        },
      },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(StatusCodes.OK).json({
      success: true,
      message: "Updated successfully",
    });
  } catch (error) {
    console.error("Update error:", error);

    if (error.code === 11000) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message: "Username already exists",
      });
    }

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Unable to update user",
    });
  }
});

// ---------------------------------------------
// CHECK AUTH
// ---------------------------------------------

router.get("/checkAuth", authenticateToken, (req, res) => {
  return res.status(StatusCodes.OK).json({
    success: true,
    message: "Authenticated successfully",
  });
});

// ---------------------------------------------
// LOGOUT
// ---------------------------------------------

router.post("/logout", authenticateToken, async (req, res) => {
  try {
    // Invalidate every previously issued workspace unlock token.
    const updatedUser = await user.findByIdAndUpdate(
      req.user.id,
      {
        $inc: {
          workspaceUnlockVersion: 1,
        },
      },
      {
        new: true,
      }
    );

    if (!updatedUser) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found",
      });
    }

    // Clear the cookie using the same options used when issuing it.
    res.clearCookie(
      "accessToken",
      getAuthCookieOptions()
    );

    return res.status(StatusCodes.OK).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Unable to logout. Please try again.",
    });
  }
});

// ---------------------------------------------
// GET USER
// ---------------------------------------------

router.get("/user", authenticateToken, async (req, res) => {
  try {
    const u = await user
      .findById(req.user.id)
      .select("-password -recent -createdAt -lastModified");

    if (!u) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found",
      });
    }

    const WScount = await WS.countDocuments({
      uid: u._id,
    });

    const nameParts = (u.name || "").split(" ");

    return res.status(StatusCodes.OK).json({
      data: {
        username: u.username,
        firstName: nameParts[0] || "",
        lastName: nameParts.slice(1).join(" "),
        WScount,
        img_count: u.img_count,
        email: u.email,
      },
      message: "Data sent",
      success: true,
    });
  } catch (error) {
    console.error("Get user error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Unable to fetch user",
    });
  }
});

module.exports = router;
