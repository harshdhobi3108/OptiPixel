
const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { StatusCodes } = require("http-status-codes");

const User = require("../schemas/userSchema");
const Workspace = require("../schemas/workspaceSchema");
const authenticateToken = require("../middleware/authenticateToken");

const router = express.Router();

// =============================================
// CONFIGURATION
// =============================================

const INVITATION_EXPIRY_DAYS = 7;
const ALLOWED_ROLES = ["viewer", "editor"];

const isValidObjectId = (value) =>
  typeof value === "string" &&
  mongoose.Types.ObjectId.isValid(value);

const sendError = (res, status, message) =>
  res.status(status).json({ success: false, message });

const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const getDisplayName = (account) => {
  if (!account) return "An OptiPixel user";

  return (
    account.name ||
    account.username ||
    account.email ||
    "An OptiPixel user"
  );
};

const getUserId = (value) => {
  if (!value) return "";

  if (typeof value === "object" && value._id) {
    return String(value._id);
  }

  return String(value);
};

const getFrontendUrl = () => {
  const configuredUrl = process.env.FRONTEND_URL;

  if (!configuredUrl?.trim()) {
    const error = new Error("FRONTEND_URL is not configured.");
    error.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
    throw error;
  }

  const frontendUrl = configuredUrl
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");

  let parsedUrl;

  try {
    parsedUrl = new URL(frontendUrl);
  } catch {
    const error = new Error("FRONTEND_URL must be a valid URL.");
    error.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
    throw error;
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    const error = new Error("FRONTEND_URL must use HTTP or HTTPS.");
    error.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
    throw error;
  }

  if (
    process.env.NODE_ENV === "production" &&
    parsedUrl.protocol !== "https:"
  ) {
    const error = new Error("FRONTEND_URL must use HTTPS in production.");
    error.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
    throw error;
  }

  return frontendUrl;
};

// =============================================
// EMAIL CONFIGURATION
// =============================================

const getMailer = () => {
  const requiredVariables = [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
  ];

  const missing = requiredVariables.filter(
    (key) => !process.env[key]?.trim()
  );

  if (missing.length) {
    const error = new Error(
      `Email service is not configured. Missing: ${missing.join(", ")}`
    );
    error.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
    throw error;
  }

  const port = Number(process.env.SMTP_PORT);

  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    const error = new Error("SMTP_PORT must be a valid port number.");
    error.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
    throw error;
  }

  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE.toLowerCase() === "true"
      : port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

// =============================================
// INVITATION TOKEN HELPERS
// =============================================

const createInvitationToken = () => {
  const rawToken = crypto.randomBytes(32).toString("hex");

  const tokenHash = crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");

  return { rawToken, tokenHash };
};

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const verifyInvitationToken = (providedToken, storedHash) => {
  if (
    typeof providedToken !== "string" ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  const providedBuffer = Buffer.from(hashToken(providedToken), "hex");
  const storedBuffer = Buffer.from(storedHash, "hex");

  if (providedBuffer.length !== 32 || storedBuffer.length !== 32) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuffer, storedBuffer);
};

const createInvitationUrl = (invitationId, rawToken) => {
  const frontendUrl = getFrontendUrl();

  return (
    `${frontendUrl}/invitations` +
    `?invitationId=${encodeURIComponent(String(invitationId))}` +
    `&token=${encodeURIComponent(rawToken)}`
  );
};

// =============================================
// OWNER WORKSPACE LOOKUP
// =============================================

const findOwnedWorkspace = async (workspaceId, userId) => {
  if (!isValidObjectId(String(workspaceId))) return null;

  return Workspace.findOne({
    _id: workspaceId,
    uid: userId,
  });
};

// =============================================
// PREMIUM INVITATION EMAIL
// =============================================

const sendInvitationEmail = async ({
  transporter,
  email,
  workspace,
  invitation,
  rawToken,
  inviter,
}) => {
  const invitationUrl = createInvitationUrl(
    invitation._id,
    rawToken
  );

  const inviterName = getDisplayName(inviter);
  const role = invitation.role === "editor" ? "Editor" : "Viewer";

  const roleDescription =
    invitation.role === "editor"
      ? "Upload images, manage workspace content and collaborate with other members."
      : "Access and view workspace images and content.";

  const expiryDate = new Date(invitation.expiresAt).toLocaleDateString(
    "en-IN",
    { day: "numeric", month: "long", year: "numeric" }
  );

  const safe = {
    inviter: escapeHtml(inviterName),
    workspace: escapeHtml(workspace.name),
    email: escapeHtml(email),
    url: escapeHtml(invitationUrl),
    role: escapeHtml(role),
    roleDescription: escapeHtml(roleDescription),
    expiry: escapeHtml(expiryDate),
  };

  const text = `
OPTIPIXEL
WORKSPACE COLLABORATION

You're invited to collaborate.

${inviterName} has invited you to join "${workspace.name}".

Workspace: ${workspace.name}
Invited by: ${inviterName}
Your access: ${role}
Details: ${roleDescription}
Invited email: ${email}
Expires: ${expiryDate}

Accept your invitation:
${invitationUrl}

This invitation is private and intended for ${email}.
If you weren't expecting this invitation, you can safely ignore this email.

OptiPixel — Workspace collaboration, made simple.
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <title>You're invited to OptiPixel</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background: #111111;
      color: #F4F0E8;
      font-family: Arial, Helvetica, sans-serif;
    }
    table { border-collapse: collapse; }
    a { text-decoration: none; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 12px !important; }
      .email-card { padding: 30px 22px !important; }
      .email-heading { font-size: 28px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#111111;color:#F4F0E8;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    ${safe.inviter} invited you to collaborate on ${safe.workspace}.
  </div>

  <table role="presentation" width="100%" bgcolor="#111111">
    <tr>
      <td align="center" class="email-wrapper" style="padding:42px 18px;">
        <table role="presentation" width="100%" style="max-width:600px;">

          <tr>
            <td align="center" style="padding-bottom:25px;">
              <table role="presentation">
                <tr>
                  <td width="39" height="39" align="center" valign="middle"
                    bgcolor="#FF8A50"
                    style="background:#FF8A50;border-radius:11px;color:#111;font-size:23px;font-weight:800;">
                    O
                  </td>
                  <td style="padding-left:11px;color:#F4F0E8;font-size:23px;font-weight:800;">
                    OptiPixel
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="email-card" bgcolor="#1C1C1C"
              style="padding:42px;background:#1C1C1C;border:1px solid #303030;border-radius:18px;">

              <p style="margin:0 0 17px;color:#FF8A50;font-size:10px;font-weight:800;letter-spacing:2px;">
                WORKSPACE COLLABORATION
              </p>

              <h1 class="email-heading"
                style="margin:0 0 17px;color:#F4F0E8;font-size:34px;line-height:1.2;letter-spacing:-1px;">
                You're invited<br />to collaborate.
              </h1>

              <p style="margin:0;color:#AAA49A;font-size:14px;line-height:1.85;">
                Hello,<br /><br />
                <strong style="color:#F4F0E8;">${safe.inviter}</strong>
                has invited you to join their OptiPixel workspace.
                Collaborate, organize images and work together in one shared space.
              </p>

              <table role="presentation" width="100%" bgcolor="#242424"
                style="margin-top:28px;background:#242424;border:1px solid #363636;border-radius:12px;">
                <tr>
                  <td style="padding:23px;">
                    <p style="margin:0 0 9px;color:#89847C;font-size:9px;font-weight:800;letter-spacing:1.7px;">
                      YOU'VE BEEN INVITED TO
                    </p>
                    <h2 style="margin:0;color:#F4F0E8;font-size:21px;overflow-wrap:anywhere;">
                      ${safe.workspace}
                    </h2>
                    <p style="margin:8px 0 0;color:#AAA49A;font-size:12px;">
                      Invited by ${safe.inviter}
                    </p>

                    <div style="height:1px;margin:20px 0;background:#383838;"></div>

                    <p style="margin:0 0 9px;color:#89847C;font-size:9px;font-weight:800;letter-spacing:1.7px;">
                      YOUR ACCESS LEVEL
                    </p>
                    <span style="display:inline-block;padding:8px 14px;background:#38271F;border:1px solid #66402D;border-radius:30px;color:#FF9B6B;font-size:12px;font-weight:800;">
                      ${safe.role}
                    </span>
                    <p style="margin:11px 0 0;color:#AAA49A;font-size:12px;line-height:1.7;">
                      ${safe.roleDescription}
                    </p>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" style="margin-top:29px;">
                <tr>
                  <td align="center" bgcolor="#FF8A50" style="background:#FF8A50;border-radius:9px;">
                    <a href="${safe.url}" target="_blank"
                      style="display:block;padding:16px 20px;color:#111;font-size:14px;font-weight:800;text-align:center;">
                      Accept invitation &nbsp; &#8594;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:23px 0 0;color:#AAA49A;font-size:12px;line-height:1.7;">
                This invitation expires on
                <strong style="color:#F4F0E8;">${safe.expiry}</strong>.
              </p>

              <div style="height:1px;margin:27px 0 22px;background:#383838;"></div>

              <p style="margin:0 0 10px;color:#AAA49A;font-size:11px;line-height:1.6;">
                Having trouble with the button? Copy this link into your browser:
              </p>
              <p style="margin:0;font-size:11px;line-height:1.8;overflow-wrap:anywhere;word-break:break-all;">
                <a href="${safe.url}" target="_blank" style="color:#FF9B6B;text-decoration:underline;">
                  ${safe.url}
                </a>
              </p>
            </td>
          </tr>

          <tr>
            <td bgcolor="#171717"
              style="padding:21px 25px;background:#171717;border:1px solid #292929;border-top:0;border-radius:0 0 12px 12px;">
              <p style="margin:0;color:#AAA49A;font-size:11px;line-height:1.8;">
                <strong style="color:#E8E2D8;">Your invitation is private.</strong><br />
                This invitation was created for
                <strong style="color:#F4F0E8;">${safe.email}</strong>.
                Sign in using this account to accept it. Never share your invitation link.
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:29px 15px 0;">
              <p style="margin:0 0 8px;color:#F4F0E8;font-size:13px;font-weight:800;">
                OptiPixel
              </p>
              <p style="margin:0 0 12px;color:#89847C;font-size:11px;">
                Workspace collaboration, made simple.
              </p>
              <p style="margin:0;color:#68645E;font-size:10px;line-height:1.7;">
                If you weren't expecting this invitation, you can safely ignore this email.
              </p>
              <p style="margin:19px 0 0;color:#68645E;font-size:10px;">
                &copy; ${new Date().getFullYear()} OptiPixel. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: `You're invited to "${workspace.name}" on OptiPixel`,
    text,
    html,
  });
};

// =============================================
// OWNER NOTIFICATION — MEMBER JOINED
// =============================================

const sendMemberJoinedEmail = async ({
  owner,
  member,
  workspace,
  role,
  joinedAt,
}) => {
  if (!owner?.email) {
    throw new Error("Workspace owner email address was not found.");
  }

  const frontendUrl = getFrontendUrl();
  const transporter = getMailer();

  const ownerName = getDisplayName(owner);
  const memberName = getDisplayName(member);
  const accessRole = role === "editor" ? "Editor" : "Viewer";

  const formattedDate = new Date(joinedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const safe = {
    owner: escapeHtml(ownerName),
    member: escapeHtml(memberName),
    email: escapeHtml(member.email || ""),
    workspace: escapeHtml(workspace.name),
    role: escapeHtml(accessRole),
    date: escapeHtml(formattedDate),
    dashboard: escapeHtml(frontendUrl),
  };

  const text = `
OPTIPIXEL
NEW WORKSPACE MEMBER

Hello ${ownerName},

Good news! ${memberName} has accepted your invitation and joined your workspace.

WORKSPACE
${workspace.name}

NEW MEMBER
${memberName}
${member.email || ""}

ACCESS LEVEL
${accessRole}

JOINED
${formattedDate}

Open OptiPixel:
${frontendUrl}

Your workspace is ready for another great collaboration.

OptiPixel — Workspace collaboration, made simple.
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <title>A new member joined your workspace</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background: #111111;
      color: #F4F0E8;
      font-family: Arial, Helvetica, sans-serif;
    }
    table { border-collapse: collapse; }
    a { text-decoration: none; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 12px !important; }
      .email-card { padding: 30px 22px !important; }
      .email-heading { font-size: 28px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#111111;color:#F4F0E8;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    ${safe.member} has joined your OptiPixel workspace.
  </div>

  <table role="presentation" width="100%" bgcolor="#111111">
    <tr>
      <td align="center" class="email-wrapper" style="padding:42px 18px;">
        <table role="presentation" width="100%" style="max-width:600px;">

          <tr>
            <td align="center" style="padding-bottom:25px;">
              <table role="presentation">
                <tr>
                  <td width="39" height="39" align="center" valign="middle"
                    bgcolor="#FF8A50"
                    style="background:#FF8A50;border-radius:11px;color:#111;font-size:23px;font-weight:800;">
                    O
                  </td>
                  <td style="padding-left:11px;color:#F4F0E8;font-size:23px;font-weight:800;">
                    OptiPixel
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="email-card" bgcolor="#1C1C1C"
              style="padding:42px;background:#1C1C1C;border:1px solid #303030;border-radius:18px;">

              <div style="width:52px;height:52px;line-height:52px;text-align:center;background:#203328;border:1px solid #31563D;border-radius:15px;color:#83C994;font-size:25px;font-weight:800;">
                &#10003;
              </div>

              <p style="margin:25px 0 13px;color:#FF8A50;font-size:10px;font-weight:800;letter-spacing:2px;">
                COLLABORATION UPDATE
              </p>

              <h1 class="email-heading"
                style="margin:0 0 17px;color:#F4F0E8;font-size:34px;line-height:1.2;letter-spacing:-1px;">
                A new member<br />just joined.
              </h1>

              <p style="margin:0;color:#AAA49A;font-size:14px;line-height:1.85;">
                Hello <strong style="color:#F4F0E8;">${safe.owner}</strong>,<br /><br />
                Great news! Someone you invited has accepted your invitation
                and is now part of your OptiPixel workspace.
              </p>

              <table role="presentation" width="100%" bgcolor="#242424"
                style="margin-top:28px;background:#242424;border:1px solid #363636;border-radius:12px;">
                <tr>
                  <td style="padding:23px;">
                    <p style="margin:0 0 9px;color:#89847C;font-size:9px;font-weight:800;letter-spacing:1.7px;">
                      WORKSPACE
                    </p>
                    <h2 style="margin:0;color:#F4F0E8;font-size:21px;overflow-wrap:anywhere;">
                      ${safe.workspace}
                    </h2>

                    <div style="height:1px;margin:20px 0;background:#383838;"></div>

                    <p style="margin:0 0 10px;color:#89847C;font-size:9px;font-weight:800;letter-spacing:1.7px;">
                      NEW MEMBER
                    </p>

                    <p style="margin:0;color:#F4F0E8;font-size:17px;font-weight:800;">
                      ${safe.member}
                    </p>
                    <p style="margin:6px 0 0;color:#AAA49A;font-size:12px;overflow-wrap:anywhere;">
                      ${safe.email}
                    </p>

                    <div style="height:1px;margin:20px 0;background:#383838;"></div>

                    <table role="presentation" width="100%">
                      <tr>
                        <td valign="top">
                          <p style="margin:0 0 8px;color:#89847C;font-size:9px;font-weight:800;letter-spacing:1.4px;">
                            ACCESS LEVEL
                          </p>
                          <span style="display:inline-block;padding:8px 13px;background:#38271F;border:1px solid #66402D;border-radius:30px;color:#FF9B6B;font-size:12px;font-weight:800;">
                            ${safe.role}
                          </span>
                        </td>
                        <td valign="top" align="right">
                          <p style="margin:0 0 8px;color:#89847C;font-size:9px;font-weight:800;letter-spacing:1.4px;">
                            JOINED
                          </p>
                          <p style="margin:0;color:#E8E2D8;font-size:11px;line-height:1.6;">
                            ${safe.date}
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" style="margin-top:29px;">
                <tr>
                  <td align="center" bgcolor="#FF8A50" style="background:#FF8A50;border-radius:9px;">
                    <a href="${safe.dashboard}" target="_blank"
                      style="display:block;padding:16px 20px;color:#111;font-size:14px;font-weight:800;text-align:center;">
                      Open OptiPixel &nbsp; &#8594;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:22px 0 0;color:#AAA49A;font-size:12px;line-height:1.7;">
                Your workspace is ready for another great collaboration.
                You can manage members and their access levels from your workspace.
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:29px 15px 0;">
              <p style="margin:0 0 8px;color:#F4F0E8;font-size:13px;font-weight:800;">
                OptiPixel
              </p>
              <p style="margin:0 0 12px;color:#89847C;font-size:11px;">
                Workspace collaboration, made simple.
              </p>
              <p style="margin:0;color:#68645E;font-size:10px;line-height:1.7;">
                You received this notification because you own the workspace above.
              </p>
              <p style="margin:19px 0 0;color:#68645E;font-size:10px;">
                &copy; ${new Date().getFullYear()} OptiPixel. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: owner.email,
    subject: `${memberName} joined "${workspace.name}" on OptiPixel`,
    text,
    html,
  });
};

// =============================================
// AUTHENTICATION
// =============================================

router.use(authenticateToken);

// =============================================
// INVITE A USER
// OWNER ONLY
// POST /sharing/workspaces/:workspaceId/invitations
// =============================================

router.post(
  "/workspaces/:workspaceId/invitations",
  async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const email = normalizeEmail(req.body?.email);

      const role =
        typeof req.body?.role === "string"
          ? req.body.role.trim().toLowerCase()
          : "viewer";

      if (!isValidObjectId(workspaceId)) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid workspace ID."
        );
      }

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Please provide a valid email address."
        );
      }

      if (!ALLOWED_ROLES.includes(role)) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Role must be either viewer or editor."
        );
      }

      const workspace = await findOwnedWorkspace(
        workspaceId,
        req.user.id
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      let transporter;

      try {
        getFrontendUrl();
        transporter = getMailer();
      } catch (error) {
        return sendError(
          res,
          error.statusCode || StatusCodes.SERVICE_UNAVAILABLE,
          error.message
        );
      }

      const invitee = await User.findOne({ email })
        .select("_id email username name");

      if (!invitee) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "This email does not belong to an existing OptiPixel account."
        );
      }

      if (
        String(invitee._id) === String(req.user.id) ||
        getUserId(workspace.uid) === String(invitee._id)
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "You cannot invite the workspace owner."
        );
      }

      const existingMember = (workspace.members || []).find(
        (member) => getUserId(member.user) === String(invitee._id)
      );

      if (existingMember) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "This user is already a workspace member."
        );
      }

      const now = new Date();
      let expiredInvitationsUpdated = false;

      for (const invitation of workspace.invitations || []) {
        if (
          invitation.status === "pending" &&
          invitation.expiresAt <= now
        ) {
          invitation.status = "expired";
          expiredInvitationsUpdated = true;
        }
      }

      if (expiredInvitationsUpdated) {
        await workspace.save();
      }

      const duplicateInvitation = (workspace.invitations || []).find(
        (invitation) =>
          getUserId(invitation.invitee) === String(invitee._id) &&
          invitation.status === "pending" &&
          invitation.expiresAt > now
      );

      if (duplicateInvitation) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "A pending invitation already exists for this user."
        );
      }

      const inviter = await User.findById(req.user.id)
        .select("username name email");

      if (!inviter) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Your user account could not be found."
        );
      }

      const { rawToken, tokenHash } = createInvitationToken();

      const invitationExpiry = new Date(
        Date.now() + INVITATION_EXPIRY_DAYS * 24 * 60 * 60 * 1000
      );

      workspace.invitations.push({
        invitee: invitee._id,
        email,
        invitedBy: req.user.id,
        role,
        tokenHash,
        status: "pending",
        expiresAt: invitationExpiry,
      });

      const savedInvitation =
        workspace.invitations[workspace.invitations.length - 1];

      await workspace.save();

      try {
        await sendInvitationEmail({
          transporter,
          email,
          workspace,
          invitation: savedInvitation,
          rawToken,
          inviter,
        });
      } catch (mailError) {
        console.error(
          "Workspace invitation email failed:",
          mailError.message
        );

        try {
          workspace.invitations.pull({ _id: savedInvitation._id });
          await workspace.save();
        } catch (rollbackError) {
          console.error(
            "Invitation rollback failed:",
            rollbackError.message
          );
        }

        return sendError(
          res,
          StatusCodes.BAD_GATEWAY,
          "The invitation email could not be sent. Please check your email configuration and try again."
        );
      }

      return res.status(StatusCodes.CREATED).json({
        success: true,
        message: `Invitation sent to ${email}.`,
        data: {
          invitationId: savedInvitation._id,
          email,
          role,
          status: "pending",
          expiresAt: savedInvitation.expiresAt,
        },
      });
    } catch (error) {
      console.error("Create invitation error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to create workspace invitation."
      );
    }
  }
);

// =============================================
// GET MY INVITATIONS
// GET /sharing/invitations
// =============================================

router.get("/invitations", async (req, res) => {
  try {
    const workspaces = await Workspace.find({
      invitations: {
        $elemMatch: {
          invitee: req.user.id,
          status: "pending",
        },
      },
    })
      .select("name uid invitations")
      .populate("uid", "username name")
      .populate("invitations.invitedBy", "username name");

    const now = new Date();
    const invitations = [];

    for (const workspace of workspaces) {
      let workspaceChanged = false;

      for (const invitation of workspace.invitations || []) {
        if (
          getUserId(invitation.invitee) !== String(req.user.id) ||
          invitation.status !== "pending"
        ) {
          continue;
        }

        if (!invitation.expiresAt || invitation.expiresAt <= now) {
          invitation.status = "expired";
          workspaceChanged = true;
          continue;
        }

        invitations.push({
          _id: invitation._id,
          workspaceId: workspace._id,
          workspaceName: workspace.name,
          owner: {
            username: workspace.uid?.username || "",
            name: workspace.uid?.name || "",
          },
          invitedBy: {
            username: invitation.invitedBy?.username || "",
            name: invitation.invitedBy?.name || "",
          },
          email: invitation.email,
          role: invitation.role,
          status: invitation.status,
          expiresAt: invitation.expiresAt,
          createdAt: invitation.createdAt,
        });
      }

      if (workspaceChanged) await workspace.save();
    }

    invitations.sort(
      (a, b) =>
        new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    return res.status(StatusCodes.OK).json({
      success: true,
      data: invitations,
    });
  } catch (error) {
    console.error("Get invitations error:", error);

    return sendError(
      res,
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Unable to retrieve your invitations."
    );
  }
});

// =============================================
// ACCEPT OR REJECT INVITATION
// =============================================

const respondToInvitation = async (req, res, action) => {
  try {
    const { invitationId } = req.params;
    const token = req.body?.token;

    if (!isValidObjectId(invitationId)) {
      return sendError(
        res,
        StatusCodes.BAD_REQUEST,
        "Invalid invitation ID."
      );
    }

    if (
      typeof token !== "string" ||
      token.length < 32 ||
      token.length > 256
    ) {
      return sendError(
        res,
        StatusCodes.BAD_REQUEST,
        "A valid invitation token is required."
      );
    }

    const workspace = await Workspace.findOne({
      invitations: {
        $elemMatch: {
          _id: invitationId,
          invitee: req.user.id,
        },
      },
    }).select("+invitations.tokenHash");

    if (!workspace) {
      return sendError(
        res,
        StatusCodes.NOT_FOUND,
        "Invitation not found or it does not belong to your account."
      );
    }

    const invitation = workspace.invitations.id(invitationId);

    if (!invitation) {
      return sendError(
        res,
        StatusCodes.NOT_FOUND,
        "Invitation not found."
      );
    }

    if (invitation.status !== "pending") {
      return sendError(
        res,
        StatusCodes.CONFLICT,
        `This invitation is already ${invitation.status}.`
      );
    }

    if (!invitation.expiresAt || invitation.expiresAt <= new Date()) {
      invitation.status = "expired";
      await workspace.save();

      return sendError(
        res,
        StatusCodes.GONE,
        "This invitation has expired."
      );
    }

    const currentUser = await User.findById(req.user.id)
      .select("email name username");

    if (!currentUser) {
      return sendError(
        res,
        StatusCodes.NOT_FOUND,
        "Your user account could not be found."
      );
    }

    if (
      normalizeEmail(currentUser.email) !==
      normalizeEmail(invitation.email)
    ) {
      return sendError(
        res,
        StatusCodes.FORBIDDEN,
        "This invitation was sent to a different email address."
      );
    }

    if (!verifyInvitationToken(token, invitation.tokenHash)) {
      return sendError(
        res,
        StatusCodes.UNAUTHORIZED,
        "Invalid invitation token."
      );
    }

    const acceptedRole = invitation.role;
    const joinedAt = new Date();

    if (action === "accept") {
      const alreadyMember = (workspace.members || []).some(
        (member) => getUserId(member.user) === String(req.user.id)
      );

      if (!alreadyMember) {
        workspace.members.push({
          user: req.user.id,
          role: acceptedRole,
          joinedAt,
        });
      }

      invitation.status = "accepted";
    } else {
      invitation.status = "rejected";
    }

    invitation.respondedAt = joinedAt;

    // Save membership and invitation status before sending email.
    await workspace.save();

    // Owner notification must never undo a successful acceptance.
    if (action === "accept") {
      try {
        const owner = await User.findById(workspace.uid)
          .select("name username email");

        await sendMemberJoinedEmail({
          owner,
          member: currentUser,
          workspace,
          role: acceptedRole,
          joinedAt,
        });
      } catch (notificationError) {
        console.error(
          "Workspace member notification email failed:",
          notificationError.message
        );
      }
    }

    return res.status(StatusCodes.OK).json({
      success: true,
      message:
        action === "accept"
          ? "You have joined the workspace successfully."
          : "Workspace invitation rejected.",
      data: {
        workspaceId: workspace._id,
        workspaceName: workspace.name,
        role: action === "accept" ? acceptedRole : undefined,
        status: invitation.status,
      },
    });
  } catch (error) {
    console.error(`Invitation ${action} error:`, error);

    return sendError(
      res,
      StatusCodes.INTERNAL_SERVER_ERROR,
      `Unable to ${action} this invitation.`
    );
  }
};

// =============================================
// ACCEPT INVITATION
// =============================================

router.post(
  "/invitations/:invitationId/accept",
  (req, res) => respondToInvitation(req, res, "accept")
);

// =============================================
// REJECT INVITATION
// =============================================

router.post(
  "/invitations/:invitationId/reject",
  (req, res) => respondToInvitation(req, res, "reject")
);

// =============================================
// GET WORKSPACE MEMBERS
// OWNER ONLY
// =============================================

router.get(
  "/workspaces/:workspaceId/members",
  async (req, res) => {
    try {
      const workspace = await findOwnedWorkspace(
        req.params.workspaceId,
        req.user.id
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      await workspace.populate("members.user", "username name email");
      await workspace.populate(
        "invitations.invitee",
        "username name email"
      );
      await workspace.populate("invitations.invitedBy", "username name");

      const members = (workspace.members || []).map((member) => ({
        _id: member._id,
        userId: member.user?._id || null,
        username: member.user?.username || "",
        name: member.user?.name || "",
        email: member.user?.email || "",
        role: member.role,
        joinedAt: member.joinedAt,
      }));

      const invitations = (workspace.invitations || [])
        .filter(
          (invitation) =>
            invitation.status === "pending" &&
            invitation.expiresAt > new Date()
        )
        .map((invitation) => ({
          _id: invitation._id,
          email: invitation.email,
          invitee: {
            username: invitation.invitee?.username || "",
            name: invitation.invitee?.name || "",
          },
          invitedBy: {
            username: invitation.invitedBy?.username || "",
            name: invitation.invitedBy?.name || "",
          },
          role: invitation.role,
          status: invitation.status,
          expiresAt: invitation.expiresAt,
          createdAt: invitation.createdAt,
        }));

      return res.status(StatusCodes.OK).json({
        success: true,
        data: {
          workspace: {
            _id: workspace._id,
            name: workspace.name,
          },
          owner: {
            userId: getUserId(workspace.uid),
            isOwner: true,
          },
          members,
          invitations,
        },
      });
    } catch (error) {
      console.error("Get workspace members error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to retrieve workspace members."
      );
    }
  }
);

// =============================================
// CHANGE MEMBER ROLE
// OWNER ONLY
// =============================================

router.patch(
  "/workspaces/:workspaceId/members/:memberId",
  async (req, res) => {
    try {
      const { workspaceId, memberId } = req.params;

      const role =
        typeof req.body?.role === "string"
          ? req.body.role.trim().toLowerCase()
          : "";

      if (
        !isValidObjectId(workspaceId) ||
        !isValidObjectId(memberId)
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid workspace or member ID."
        );
      }

      if (!ALLOWED_ROLES.includes(role)) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Role must be either viewer or editor."
        );
      }

      const workspace = await findOwnedWorkspace(
        workspaceId,
        req.user.id
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      const member = workspace.members.id(memberId);

      if (!member) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace member not found."
        );
      }

      if (getUserId(member.user) === getUserId(workspace.uid)) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "The workspace owner's role cannot be changed."
        );
      }

      member.role = role;
      await workspace.save();

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Member role updated successfully.",
        data: {
          memberId: member._id,
          role: member.role,
        },
      });
    } catch (error) {
      console.error("Change member role error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to update member role."
      );
    }
  }
);

// =============================================
// REMOVE MEMBER
// OWNER ONLY
// =============================================

router.delete(
  "/workspaces/:workspaceId/members/:memberId",
  async (req, res) => {
    try {
      const { workspaceId, memberId } = req.params;

      if (
        !isValidObjectId(workspaceId) ||
        !isValidObjectId(memberId)
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid workspace or member ID."
        );
      }

      const workspace = await findOwnedWorkspace(
        workspaceId,
        req.user.id
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      const member = workspace.members.id(memberId);

      if (!member) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace member not found."
        );
      }

      if (getUserId(member.user) === getUserId(workspace.uid)) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "The workspace owner cannot be removed."
        );
      }

      member.deleteOne();
      await workspace.save();

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Member removed from workspace.",
      });
    } catch (error) {
      console.error("Remove workspace member error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to remove workspace member."
      );
    }
  }
);

// =============================================
// REVOKE INVITATION
// OWNER ONLY
// =============================================

router.delete(
  "/workspaces/:workspaceId/invitations/:invitationId",
  async (req, res) => {
    try {
      const { workspaceId, invitationId } = req.params;

      if (
        !isValidObjectId(workspaceId) ||
        !isValidObjectId(invitationId)
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid workspace or invitation ID."
        );
      }

      const workspace = await findOwnedWorkspace(
        workspaceId,
        req.user.id
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      const invitation = workspace.invitations.id(invitationId);

      if (!invitation) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Invitation not found."
        );
      }

      if (invitation.status !== "pending") {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          `This invitation is already ${invitation.status}.`
        );
      }

      invitation.status = "revoked";
      invitation.respondedAt = new Date();

      await workspace.save();

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Invitation revoked successfully.",
      });
    } catch (error) {
      console.error("Revoke invitation error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to revoke invitation."
      );
    }
  }
);

// =============================================
// EXPORT ROUTER
// =============================================

module.exports = router;
