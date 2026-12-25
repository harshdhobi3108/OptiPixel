
const express = require("express");
const user = require("../schemas/userSchema");
const WS = require("../schemas/workspaceSchema");
const authenticateToken = require("../middleware/authenticateToken");
const { StatusCodes } = require("http-status-codes");

const router = express.Router();

const upload = require("../middleware/multerMW");
const validateImage = require("../middleware/validateImageMW");

const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");
const AWS = require("aws-sdk");

const {
  hashWorkspacePassword,
  verifyWorkspacePassword,
  issueWorkspaceUnlock,
  clearWorkspaceUnlock,
  requireWorkspaceUnlock,
  MAX_FAILED_ATTEMPTS,
  LOCKOUT_MINUTES,
} = require("../middleware/workspaceProtection");

const {
  ROLES,
  getWorkspaceAccess,
} = require("../middleware/workspaceAccess");

// =============================================
// STORAGE CONFIGURATION
// =============================================

const STORAGE_LIMITS = {
  free: 500 * 1024 * 1024,
  pro: 5 * 1024 * 1024 * 1024,
  business: 20 * 1024 * 1024 * 1024,
};

const PLAN_NAMES = {
  free: "Free",
  pro: "Pro",
  business: "Business",
};

const MB = 1024 * 1024;
const GB = 1024 * 1024 * 1024;

// =============================================
// AWS S3 CONFIGURATION
// =============================================

const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET;

if (!BUCKET_NAME) {
  throw new Error("AWS_S3_BUCKET is missing from Backend/.env");
}

if (
  !process.env.AWS_ACCESS_KEY_ID ||
  !process.env.AWS_SECRET_ACCESS_KEY ||
  !process.env.AWS_REGION
) {
  throw new Error(
    "AWS credentials or AWS_REGION are missing from Backend/.env"
  );
}

const UPLOAD_DIRECTORY = path.resolve(__dirname, "../uploads");

// =============================================
// GENERAL HELPERS
// =============================================

const sendError = (res, status, message, extra = {}) => {
  return res.status(status).json({
    success: false,
    message,
    ...extra,
  });
};

const formatStorage = (bytes = 0) => {
  const value = Math.max(0, Number(bytes) || 0);

  if (value >= GB) {
    return `${(value / GB).toFixed(2)} GB`;
  }

  return `${(value / MB).toFixed(2)} MB`;
};

const getPlanLimit = (plan) => {
  return STORAGE_LIMITS[plan] || STORAGE_LIMITS.free;
};

const getStorageDetails = (currentUser) => {
  const plan = currentUser.plan || "free";

  const storageLimitBytes =
    currentUser.storageLimitBytes || getPlanLimit(plan);

  const storageUsedBytes = Math.max(
    0,
    currentUser.storageUsedBytes || 0
  );

  const storageRemainingBytes = Math.max(
    0,
    storageLimitBytes - storageUsedBytes
  );

  const usagePercentage =
    storageLimitBytes > 0
      ? Math.min(
          100,
          Number(
            (
              (storageUsedBytes / storageLimitBytes) *
              100
            ).toFixed(2)
          )
        )
      : 0;

  return {
    plan,
    planName: PLAN_NAMES[plan] || "Free",
    storageLimitBytes,
    storageUsedBytes,
    storageRemainingBytes,
    storageLimit: formatStorage(storageLimitBytes),
    storageUsed: formatStorage(storageUsedBytes),
    storageRemaining: formatStorage(storageRemainingBytes),
    usagePercentage,
    storageUsageInitialized:
      currentUser.storageUsageInitialized === true,
  };
};

// =============================================
// MONGODB ID HELPER
// =============================================

const getId = (value) => {
  if (!value) return "";

  if (typeof value === "object" && value._id) {
    return String(value._id);
  }

  return String(value);
};

// =============================================
// WORKSPACE PERMISSION HELPER
// =============================================

const hasPermission = (access, permission) => {
  return Boolean(
    access &&
    Array.isArray(access.permissions) &&
    access.permissions.includes(permission)
  );
};

// =============================================
// WORKSPACE COUNT HELPERS
// =============================================

// Accepted members only.
// Workspace owner is stored separately in uid.
const getMemberCount = (workspace) => {
  return Array.isArray(workspace.members)
    ? workspace.members.length
    : 0;
};

// Only valid, unexpired pending invitations are counted.
const getPendingInvitationCount = (
  workspace,
  now = new Date()
) => {
  if (!Array.isArray(workspace.invitations)) {
    return 0;
  }

  return workspace.invitations.filter((invitation) => {
    if (invitation.status !== "pending") {
      return false;
    }

    if (!invitation.expiresAt) {
      return false;
    }

    const expiryDate = new Date(invitation.expiresAt);

    return (
      !Number.isNaN(expiryDate.getTime()) &&
      expiryDate > now
    );
  }).length;
};

// =============================================
// WORKSPACE ACCESS HELPERS
// =============================================

const findOwnedWorkspace = async (userId, workspaceName) => {
  return WS.findOne({
    uid: userId,
    name: workspaceName,
  });
};

const findAccessibleWorkspace = async (
  userId,
  workspaceName
) => {
  try {
    const workspace = await WS.findOne({
      name: workspaceName,
      $or: [
        { uid: userId },
        { "members.user": userId },
      ],
    });

    if (!workspace) {
      return null;
    }

    // getWorkspaceAccess is synchronous.
    const access = getWorkspaceAccess(workspace, userId);

    if (!hasPermission(access, "view")) {
      return null;
    }

    return {
      workspace,
      access,
    };
  } catch (error) {
    console.error("Find accessible workspace error:", error);
    throw error;
  }
};

const findAccessibleWorkspaceById = async (
  userId,
  workspaceId
) => {
  try {
    const workspace = await WS.findOne({
      _id: workspaceId,
      $or: [
        { uid: userId },
        { "members.user": userId },
      ],
    });

    if (!workspace) {
      return null;
    }

    // getWorkspaceAccess is synchronous.
    const access = getWorkspaceAccess(workspace, userId);

    if (!hasPermission(access, "view")) {
      return null;
    }

    return {
      workspace,
      access,
    };
  } catch (error) {
    console.error(
      "Find accessible workspace by ID error:",
      error
    );
    throw error;
  }
};

// =============================================
// IMAGE HELPERS
// =============================================

const getWorkspaceImageNames = (workspace) => {
  return (workspace.images || [])
    .map((image) =>
      typeof image === "string" ? image : image?.name
    )
    .filter(Boolean);
};

const getImageUploaderId = (image, workspace) => {
  if (
    typeof image === "object" &&
    image?.uploadedBy
  ) {
    return getId(image.uploadedBy);
  }

  // Legacy images were charged to the workspace owner.
  return getId(workspace.uid);
};

// =============================================
// FILE CLEANUP
// =============================================

const removeLocalFile = async (filename) => {
  if (!filename) return;

  try {
    await fs.unlink(path.join(UPLOAD_DIRECTORY, filename));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(
        "Local file cleanup failed:",
        error.message
      );
    }
  }
};

// =============================================
// S3 DELETE HELPERS
// =============================================

const deleteS3Images = async (filenames = []) => {
  const uniqueFilenames = [
    ...new Set(filenames),
  ].filter(Boolean);

  if (!uniqueFilenames.length) return;

  for (let i = 0; i < uniqueFilenames.length; i += 1000) {
    const batch = uniqueFilenames.slice(i, i + 1000);

    const result = await s3
      .deleteObjects({
        Bucket: BUCKET_NAME,
        Delete: {
          Objects: batch.map((filename) => ({
            Key: filename,
          })),
          Quiet: false,
        },
      })
      .promise();

    if (result.Errors && result.Errors.length > 0) {
      console.error("S3 deletion errors:", result.Errors);

      throw new Error(
        `Failed to delete ${result.Errors.length} image(s) from S3.`
      );
    }
  }
};

const deleteS3Image = async (filename) => {
  return deleteS3Images([filename]);
};

// =============================================
// IMAGE SIZE HELPER
// =============================================

const getImageSizeBytes = async (image) => {
  if (
    image.sizeBytes !== undefined &&
    image.sizeBytes !== null &&
    Number.isSafeInteger(Number(image.sizeBytes)) &&
    Number(image.sizeBytes) > 0
  ) {
    return Number(image.sizeBytes);
  }

  const result = await s3
    .headObject({
      Bucket: BUCKET_NAME,
      Key: image.name,
    })
    .promise();

  if (
    !Number.isSafeInteger(result.ContentLength) ||
    result.ContentLength <= 0
  ) {
    throw new Error(
      `Unable to determine actual storage size for ${image.name}`
    );
  }

  return result.ContentLength;
};

// =============================================
// STORAGE HELPERS
// =============================================

const releaseStorage = async (userId, bytes) => {
  if (!bytes || bytes <= 0) return;

  await user.updateOne(
    { _id: userId },
    [
      {
        $set: {
          storageUsedBytes: {
            $max: [
              0,
              {
                $subtract: [
                  { $ifNull: ["$storageUsedBytes", 0] },
                  bytes,
                ],
              },
            ],
          },
        },
      },
    ]
  );
};

const reserveStorage = async (userId, bytes) => {
  const result = await user.updateOne(
    {
      _id: userId,
      storageUsageInitialized: true,
      $expr: {
        $lte: [
          {
            $add: [
              { $ifNull: ["$storageUsedBytes", 0] },
              bytes,
            ],
          },
          {
            $ifNull: [
              "$storageLimitBytes",
              STORAGE_LIMITS.free,
            ],
          },
        ],
      },
    },
    {
      $inc: {
        storageUsedBytes: bytes,
      },
    }
  );

  if (result.modifiedCount === 1) {
    return { success: true };
  }

  const currentUser = await user
    .findById(userId)
    .select(
      "storageUsageInitialized storageUsedBytes storageLimitBytes plan"
    );

  if (!currentUser) {
    return {
      success: false,
      status: StatusCodes.NOT_FOUND,
      message: "User account not found.",
    };
  }

  if (currentUser.storageUsageInitialized !== true) {
    return {
      success: false,
      status: StatusCodes.CONFLICT,
      message:
        "Your storage account is being initialized. Please try again later.",
    };
  }

  const used = currentUser.storageUsedBytes || 0;

  const limit =
    currentUser.storageLimitBytes ||
    getPlanLimit(currentUser.plan);

  const remaining = Math.max(0, limit - used);

  return {
    success: false,
    status: StatusCodes.PAYLOAD_TOO_LARGE,
    message:
      "Storage limit exceeded. Upgrade your plan to upload more images.",
    storage: {
      usedBytes: used,
      limitBytes: limit,
      remainingBytes: remaining,
      used: formatStorage(used),
      limit: formatStorage(limit),
      remaining: formatStorage(remaining),
      plan: currentUser.plan || "free",
    },
  };
};

// =============================================
// USER IMAGE STATISTICS
// =============================================

const addUserImageStats = async (userId, image) => {
  return user.updateOne(
    { _id: userId },
    {
      $inc: {
        img_count: 1,
      },
      $push: {
        recent: {
          $each: [image],
          $slice: -5,
        },
      },
    }
  );
};

const removeUserImageStats = async (
  userId,
  imageNames
) => {
  const names = [...new Set(imageNames)].filter(Boolean);

  if (!names.length) return;

  await user.updateOne(
    { _id: userId },
    [
      {
        $set: {
          img_count: {
            $max: [
              0,
              {
                $subtract: [
                  { $ifNull: ["$img_count", 0] },
                  names.length,
                ],
              },
            ],
          },
          recent: {
            $filter: {
              input: { $ifNull: ["$recent", []] },
              as: "image",
              cond: {
                $not: [
                  {
                    $in: [
                      "$$image.name",
                      names,
                    ],
                  },
                ],
              },
            },
          },
        },
      },
    ]
  );
};

// =============================================
// GROUP STORAGE AND IMAGE STATS BY UPLOADER
// =============================================

const buildUploaderGroups = async (workspace) => {
  const groups = new Map();

  for (const image of workspace.images || []) {
    const imageName =
      typeof image === "string" ? image : image?.name;

    if (!imageName) continue;

    const uploaderId = getImageUploaderId(
      image,
      workspace
    );

    const imageSize =
      typeof image === "string"
        ? (
            await s3
              .headObject({
                Bucket: BUCKET_NAME,
                Key: image,
              })
              .promise()
          ).ContentLength || 0
        : await getImageSizeBytes(image);

    if (!groups.has(uploaderId)) {
      groups.set(uploaderId, {
        userId: uploaderId,
        bytes: 0,
        imageNames: [],
      });
    }

    const group = groups.get(uploaderId);

    group.bytes += imageSize;
    group.imageNames.push(imageName);
  }

  return [...groups.values()];
};

const releaseWorkspaceUploaderStats = async (groups) => {
  for (const group of groups) {
    if (group.bytes > 0) {
      await releaseStorage(group.userId, group.bytes);
    }

    await removeUserImageStats(
      group.userId,
      group.imageNames
    );
  }
};

// =============================================
// PASSWORD ATTEMPT / LOCKOUT HELPER
// =============================================

const verifyPasswordWithLockout = async (
  workspace,
  password
) => {
  const now = new Date();

  if (
    workspace.unlockBlockedUntil &&
    workspace.unlockBlockedUntil > now
  ) {
    const waitSeconds = Math.ceil(
      (
        workspace.unlockBlockedUntil.getTime() -
        now.getTime()
      ) / 1000
    );

    return {
      valid: false,
      blocked: true,
      status: StatusCodes.TOO_MANY_REQUESTS,
      message: `Too many incorrect attempts. Try again in ${Math.max(
        1,
        waitSeconds
      )} seconds.`,
    };
  }

  if (
    workspace.unlockBlockedUntil &&
    workspace.unlockBlockedUntil <= now
  ) {
    workspace.unlockBlockedUntil = null;
    workspace.failedUnlockAttempts = 0;
  }

  const valid = await verifyWorkspacePassword(
    password,
    workspace.passwordHash
  );

  if (valid) {
    workspace.failedUnlockAttempts = 0;
    workspace.unlockBlockedUntil = null;

    await workspace.save();

    return {
      valid: true,
      blocked: false,
    };
  }

  workspace.failedUnlockAttempts =
    (workspace.failedUnlockAttempts || 0) + 1;

  let message = "Incorrect workspace password.";
  let status = StatusCodes.UNAUTHORIZED;

  if (
    workspace.failedUnlockAttempts >= MAX_FAILED_ATTEMPTS
  ) {
    workspace.failedUnlockAttempts = 0;

    workspace.unlockBlockedUntil = new Date(
      Date.now() + LOCKOUT_MINUTES * 60 * 1000
    );

    message = `Too many incorrect attempts. Workspace access is temporarily blocked for ${LOCKOUT_MINUTES} minutes.`;
  }

  await workspace.save();

  return {
    valid: false,
    blocked: false,
    status,
    message,
  };
};

// =============================================
// ADD WORKSPACE
// =============================================

router.post(
  "/addWS",
  authenticateToken,
  async (req, res) => {
    try {
      const name =
        typeof req.body.name === "string"
          ? req.body.name.trim()
          : "";

      if (!name || name.length > 13) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Workspace name must be between 1 and 13 characters."
        );
      }

      const existingWorkspace = await findOwnedWorkspace(
        req.user.id,
        name
      );

      if (existingWorkspace) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "A workspace with this name already exists."
        );
      }

      const workspace = await WS.create({
        name,
        uid: req.user.id,
        images: [],
        isLocked: false,
      });

      return res.status(StatusCodes.CREATED).json({
        message: "Workspace added successfully!",
        data: {
          _id: workspace._id,
          name: workspace.name,
          isLocked: false,
          imageCount: 0,
          memberCount: 0,
          pendingInvitationCount: 0,
          role: ROLES.OWNER,
          isOwner: true,
          createdAt: workspace.createdAt,
          updatedAt: workspace.updatedAt,
        },
        success: true,
      });
    } catch (error) {
      console.error("Add workspace error:", error);

      if (error.code === 11000) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "A workspace with this name already exists."
        );
      }

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to create workspace."
      );
    }
  }
);

// =============================================
// UPLOAD IMAGE
// OWNER + EDITOR
// =============================================

router.post(
  "/addPic",
  authenticateToken,

  async (req, res, next) => {
    try {
      const workspaceName = req
        .get("X-Workspace-Name")
        ?.trim();

      if (!workspaceName) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Workspace name header is required for uploads."
        );
      }

      const result = await findAccessibleWorkspace(
        req.user.id,
        workspaceName
      );

      if (!result) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      const { workspace, access } = result;

      if (!hasPermission(access, "upload")) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "You do not have permission to upload images to this workspace."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          workspace,
          req.user.id
        ))
      ) {
        return;
      }

      req.authorizedWorkspaceId = String(workspace._id);
      req.authorizedWorkspaceName = workspace.name;

      next();
    } catch (error) {
      console.error(
        "Workspace upload authorization error:",
        error
      );

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to authorize this workspace."
      );
    }
  },

  (req, res, next) => {
    upload.single("image")(req, res, async (error) => {
      if (error) {
        if (req.file?.filename) {
          await removeLocalFile(req.file.filename);
        }

        console.error("Multer upload error:", error.message);

        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          error.message || "Unable to process uploaded image."
        );
      }

      res.once("finish", () => {
        if (req.file?.filename) {
          removeLocalFile(req.file.filename).catch(
            (cleanupError) => {
              console.error(
                "Temporary upload cleanup failed:",
                cleanupError.message
              );
            }
          );
        }
      });

      next();
    });
  },

  validateImage,

  async (req, res) => {
    let uploadedToS3 = false;
    let workspaceUpdated = false;
    let userStatsUpdated = false;
    let storageReserved = false;
    let reservationSafeToRelease = true;

    let imageName = null;
    let workspace = null;
    let fileSizeBytes = 0;

    try {
      if (!req.file) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Please select an image to upload."
        );
      }

      const workspaceName =
        typeof req.body.WSname === "string"
          ? req.body.WSname.trim()
          : "";

      if (!workspaceName) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Workspace name is required."
        );
      }

      if (workspaceName !== req.authorizedWorkspaceName) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "Upload workspace authorization mismatch."
        );
      }

      const result = await findAccessibleWorkspaceById(
        req.user.id,
        req.authorizedWorkspaceId
      );

      if (
        !result ||
        result.workspace.name !== workspaceName
      ) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found."
        );
      }

      workspace = result.workspace;

      if (!hasPermission(result.access, "upload")) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "You no longer have permission to upload to this workspace."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          workspace,
          req.user.id
        ))
      ) {
        return;
      }

      const currentUser = await user.findById(req.user.id);

      if (!currentUser) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "User account not found."
        );
      }

      if (currentUser.storageUsageInitialized !== true) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "Storage initialization is incomplete. Please try again later."
        );
      }

      fileSizeBytes = req.file.size;

      if (
        !Number.isSafeInteger(fileSizeBytes) ||
        fileSizeBytes <= 0
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid image size."
        );
      }

      imageName = req.file.filename;

      const reservation = await reserveStorage(
        req.user.id,
        fileSizeBytes
      );

      if (!reservation.success) {
        return res.status(reservation.status).json({
          success: false,
          message: reservation.message,
          ...(reservation.storage
            ? { storage: reservation.storage }
            : {}),
        });
      }

      storageReserved = true;

      const newImage = {
        name: imageName,
        uploadedAt: new Date(),
        size: (fileSizeBytes / MB).toFixed(2),
        sizeBytes: fileSizeBytes,
        uploadedBy: req.user.id,
      };

      await s3
        .upload({
          Bucket: BUCKET_NAME,
          Key: imageName,
          Body: fsSync.createReadStream(req.file.path),
          ContentType: req.file.mimetype,
        })
        .promise();

      uploadedToS3 = true;

      // Re-check the user's role immediately before saving.
      const latestWorkspace = await WS.findById(workspace._id);

      if (!latestWorkspace) {
        throw new Error("Workspace was deleted during upload.");
      }

      const latestAccess = getWorkspaceAccess(
        latestWorkspace,
        req.user.id
      );

      if (!hasPermission(latestAccess, "upload")) {
        throw new Error(
          "Workspace upload permission was revoked."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          latestWorkspace,
          req.user.id
        ))
      ) {
        throw new Error("Workspace unlock expired during upload.");
      }

      latestWorkspace.images.push(newImage);
      await latestWorkspace.save();

      workspace = latestWorkspace;
      workspaceUpdated = true;

      const statsResult = await addUserImageStats(
        req.user.id,
        newImage
      );

      if (statsResult.modifiedCount !== 1) {
        throw new Error(
          "Unable to update user image statistics."
        );
      }

      userStatsUpdated = true;

      console.log("IMAGE UPLOAD SUCCESS:", {
        imageName,
        userId: req.user.id,
        workspace: workspaceName,
        role: latestAccess.role,
        uploadedBytes: fileSizeBytes,
      });

      return res.status(StatusCodes.OK).json({
        message: "Image uploaded successfully!",
        data: {
          image: newImage,
        },
        success: true,
      });
    } catch (error) {
      console.error("Image upload error:", error);

      if (userStatsUpdated && imageName) {
        try {
          await removeUserImageStats(
            req.user.id,
            [imageName]
          );
        } catch (rollbackError) {
          reservationSafeToRelease = false;

          console.error(
            "User statistics rollback failed:",
            rollbackError
          );
        }
      }

      if (workspaceUpdated && imageName) {
        try {
          const rollbackResult = await WS.updateOne(
            {
              _id: workspace._id,
              "images.name": imageName,
            },
            {
              $pull: {
                images: {
                  name: imageName,
                },
              },
            }
          );

          if (rollbackResult.modifiedCount !== 1) {
            reservationSafeToRelease = false;
          }
        } catch (rollbackError) {
          reservationSafeToRelease = false;

          console.error(
            "Workspace rollback failed:",
            rollbackError
          );
        }
      }

      if (uploadedToS3 && imageName) {
        try {
          await deleteS3Image(imageName);
        } catch (rollbackError) {
          reservationSafeToRelease = false;

          console.error("S3 rollback failed:", rollbackError);
        }
      }

      if (storageReserved && reservationSafeToRelease) {
        try {
          await releaseStorage(
            req.user.id,
            fileSizeBytes
          );
        } catch (rollbackError) {
          console.error(
            "Storage reservation rollback failed:",
            rollbackError
          );
        }
      }

      if (res.headersSent) {
        return;
      }

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Image upload failed."
      );
    } finally {
      if (req.file?.filename) {
        await removeLocalFile(req.file.filename);
      }
    }
  }
);

// =============================================
// DELETE WORKSPACE
// OWNER ONLY
// =============================================

router.delete(
  "/deleteWS/:WSname",
  authenticateToken,
  async (req, res) => {
    try {
      const workspace = await findOwnedWorkspace(
        req.user.id,
        req.params.WSname
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          workspace,
          req.user.id
        ))
      ) {
        return;
      }

      const imageNames = getWorkspaceImageNames(workspace);

      const uploaderGroups = await buildUploaderGroups(
        workspace
      );

      try {
        await deleteS3Images(imageNames);
      } catch (s3Error) {
        console.error(
          "Workspace S3 cleanup failed:",
          s3Error
        );

        return sendError(
          res,
          StatusCodes.BAD_GATEWAY,
          "Unable to delete workspace images from storage. Workspace was not deleted."
        );
      }

      const deleteResult = await WS.deleteOne({
        _id: workspace._id,
        uid: req.user.id,
      });

      if (deleteResult.deletedCount !== 1) {
        console.error(
          "Workspace database deletion failed after S3 cleanup:",
          workspace._id
        );

        return sendError(
          res,
          StatusCodes.INTERNAL_SERVER_ERROR,
          "Images were deleted from storage, but workspace removal failed. Please contact support."
        );
      }

      try {
        await releaseWorkspaceUploaderStats(uploaderGroups);
      } catch (statsError) {
        console.error(
          "Workspace uploader storage/statistics cleanup failed:",
          statsError
        );

        return sendError(
          res,
          StatusCodes.INTERNAL_SERVER_ERROR,
          "Workspace was deleted, but some uploader storage statistics could not be updated. Please contact support."
        );
      }

      clearWorkspaceUnlock(res, workspace._id);

      const releasedStorageBytes = uploaderGroups.reduce(
        (total, group) => total + group.bytes,
        0
      );

      return res.status(StatusCodes.OK).json({
        message:
          "Workspace and all associated images deleted successfully.",
        deletedImages: imageNames.length,
        releasedStorageBytes,
        releasedStorage: formatStorage(
          releasedStorageBytes
        ),
        success: true,
      });
    } catch (error) {
      console.error("Delete workspace error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        error.message || "Unable to delete workspace."
      );
    }
  }
);

// =============================================
// DELETE IMAGE
// OWNER + EDITOR
// =============================================

router.delete(
  "/delPic/:WSname/:picName",
  authenticateToken,
  async (req, res) => {
    try {
      const { WSname, picName } = req.params;

      const result = await findAccessibleWorkspace(
        req.user.id,
        WSname
      );

      if (!result) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      const { workspace, access } = result;

      if (!hasPermission(access, "deleteImage")) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "You do not have permission to delete images."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          workspace,
          req.user.id
        ))
      ) {
        return;
      }

      const image = (workspace.images || []).find(
        (item) =>
          (typeof item === "string" ? item : item?.name) ===
          picName
      );

      if (!image) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Image not found in workspace."
        );
      }

      const uploaderId = getImageUploaderId(
        image,
        workspace
      );

      const imageSizeBytes =
        typeof image === "string"
          ? (
              await s3
                .headObject({
                  Bucket: BUCKET_NAME,
                  Key: image,
                })
                .promise()
            ).ContentLength || 0
          : await getImageSizeBytes(image);

      // Re-check permissions BEFORE deleting the S3 object.
      const latestWorkspace = await WS.findById(
        workspace._id
      );

      if (!latestWorkspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace no longer exists."
        );
      }

      const latestAccess = getWorkspaceAccess(
        latestWorkspace,
        req.user.id
      );

      if (!hasPermission(latestAccess, "deleteImage")) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "Your permission to delete images has changed. Please contact the workspace owner."
        );
      }

      const latestImage = (
        latestWorkspace.images || []
      ).find(
        (item) =>
          (typeof item === "string" ? item : item?.name) ===
          picName
      );

      if (!latestImage) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Image no longer exists in this workspace."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          latestWorkspace,
          req.user.id
        ))
      ) {
        return;
      }

      try {
        await deleteS3Image(picName);
      } catch (s3Error) {
        console.error(
          "S3 image deletion failed:",
          s3Error
        );

        return sendError(
          res,
          StatusCodes.BAD_GATEWAY,
          "Unable to delete image from storage."
        );
      }

      latestWorkspace.images = (
        latestWorkspace.images || []
      ).filter(
        (item) =>
          (typeof item === "string" ? item : item?.name) !==
          picName
      );

      await latestWorkspace.save();

      await releaseStorage(
        uploaderId,
        imageSizeBytes
      );

      await removeUserImageStats(
        uploaderId,
        [picName]
      );

      return res.status(StatusCodes.OK).json({
        message: "Image and its S3 object deleted successfully.",
        releasedStorageBytes: imageSizeBytes,
        releasedStorage: formatStorage(imageSizeBytes),
        success: true,
      });
    } catch (error) {
      console.error("Delete image error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        error.message || "Unable to delete image."
      );
    }
  }
);

// =============================================
// EDIT WORKSPACE
// OWNER ONLY
// =============================================

router.patch(
  "/editWS",
  authenticateToken,
  async (req, res) => {
    try {
      const { name, newName } = req.body || {};

      const oldName =
        typeof name === "string" ? name.trim() : "";

      const updatedName =
        typeof newName === "string" ? newName.trim() : "";

      if (
        !oldName ||
        !updatedName ||
        updatedName.length > 13
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Please provide a valid workspace name."
        );
      }

      const workspace = await findOwnedWorkspace(
        req.user.id,
        oldName
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found."
        );
      }

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          workspace,
          req.user.id
        ))
      ) {
        return;
      }

      const duplicate = await WS.findOne({
        uid: req.user.id,
        name: updatedName,
        _id: { $ne: workspace._id },
      });

      if (duplicate) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "A workspace with this name already exists."
        );
      }

      workspace.name = updatedName;
      await workspace.save();

      return res.status(StatusCodes.OK).json({
        message: "Workspace updated successfully.",
        success: true,
      });
    } catch (error) {
      console.error("Edit workspace error:", error);

      if (error.code === 11000) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "A workspace with this name already exists."
        );
      }

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to update workspace."
      );
    }
  }
);

// =============================================
// DASHBOARD
// =============================================

router.get(
  "/dashboard",
  authenticateToken,
  async (req, res) => {
    try {
      const currentUser = await user
        .findById(req.user.id)
        .select(
          "username img_count recent plan storageLimitBytes storageUsedBytes storageUsageInitialized subscription"
        );

      if (!currentUser) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "User not found."
        );
      }

      const workspaceCount = await WS.countDocuments({
        uid: req.user.id,
      });

      const lockedWorkspaces = await WS.find({
        isLocked: true,
        $or: [
          { uid: req.user.id },
          { "members.user": req.user.id },
        ],
      }).select("images");

      const lockedImageNames = new Set(
        lockedWorkspaces.flatMap((workspace) =>
          getWorkspaceImageNames(workspace)
        )
      );

      const recentImages = [
        ...(currentUser.recent || []),
      ]
        .filter(
          (image) => !lockedImageNames.has(image.name)
        )
        .reverse();

      const storage = getStorageDetails(currentUser);

      return res.status(StatusCodes.OK).json({
        message: "Dashboard data retrieved.",
        data: {
          username: currentUser.username,
          noOfWS: workspaceCount,
          noOfImg: currentUser.img_count || 0,
          recent: recentImages,

          plan: storage.plan,
          planName: storage.planName,

          storage: {
            limitBytes: storage.storageLimitBytes,
            usedBytes: storage.storageUsedBytes,
            remainingBytes: storage.storageRemainingBytes,

            limit: storage.storageLimit,
            used: storage.storageUsed,
            remaining: storage.storageRemaining,

            usagePercentage: storage.usagePercentage,
            initialized: storage.storageUsageInitialized,
          },

          subscription: currentUser.subscription || {
            status: "inactive",
          },
        },
        success: true,
      });
    } catch (error) {
      console.error("Dashboard error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to retrieve dashboard data."
      );
    }
  }
);

// =============================================
// GET ALL WORKSPACES
// OWNED + SHARED
// =============================================

router.get(
  "/workspace",
  authenticateToken,
  async (req, res) => {
    try {
      const now = new Date();

      const workspaces = await WS.find({
        $or: [
          { uid: req.user.id },
          { "members.user": req.user.id },
        ],
      })
        .select(
          "uid name isLocked createdAt updatedAt images members invitations"
        )
        .populate("uid", "username name email")
        .lean();

      const safeWorkspaces = workspaces
        .map((workspace) => {
          const isOwner =
            getId(workspace.uid) === String(req.user.id);

          const member = (workspace.members || []).find(
            (item) =>
              getId(item.user) === String(req.user.id)
          );

          const role = isOwner
            ? ROLES.OWNER
            : member?.role;

          if (
            !isOwner &&
            ![ROLES.EDITOR, ROLES.VIEWER].includes(role)
          ) {
            return null;
          }

          const memberCount = getMemberCount(workspace);

          const pendingInvitationCount =
            isOwner
              ? getPendingInvitationCount(workspace, now)
              : 0;

          return {
            _id: workspace._id,
            name: workspace.name,
            isLocked: Boolean(workspace.isLocked),

            imageCount: Array.isArray(workspace.images)
              ? workspace.images.length
              : 0,

            memberCount,
            pendingInvitationCount,

            role,
            isOwner,

            owner: workspace.uid
              ? {
                  username: workspace.uid.username || "",
                  name: workspace.uid.name || "",
                }
              : null,

            createdAt: workspace.createdAt,
            updatedAt: workspace.updatedAt,
          };
        })
        .filter(Boolean);

      return res.status(StatusCodes.OK).json({
        message: "Workspaces retrieved.",
        data: safeWorkspaces,
        success: true,
      });
    } catch (error) {
      console.error("Get workspaces error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to retrieve workspaces."
      );
    }
  }
);

// =============================================
// UNLOCK WORKSPACE
// OWNER + MEMBER
// =============================================

router.post(
  "/workspace/:WSname/unlock",
  authenticateToken,
  async (req, res) => {
    try {
      const result = await findAccessibleWorkspace(
        req.user.id,
        req.params.WSname
      );

      if (!result) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      const { workspace } = result;

      const protectedWorkspace = await WS.findById(
        workspace._id
      ).select(
        "+passwordHash +failedUnlockAttempts +unlockBlockedUntil"
      );

      if (
        !protectedWorkspace ||
        !protectedWorkspace.isLocked ||
        !protectedWorkspace.passwordHash
      ) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "This workspace is not password protected."
        );
      }

      const verification = await verifyPasswordWithLockout(
        protectedWorkspace,
        req.body?.password
      );

      if (!verification.valid) {
        return sendError(
          res,
          verification.status || StatusCodes.UNAUTHORIZED,
          verification.message
        );
      }

      await issueWorkspaceUnlock(
        res,
        protectedWorkspace,
        req.user.id
      );

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Workspace unlocked for 15 minutes.",
        data: {
          expiresIn: 900,
        },
      });
    } catch (error) {
      console.error("Workspace unlock error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to unlock this workspace."
      );
    }
  }
);

// =============================================
// LOCK WORKSPACE WHEN LEAVING
// OWNER + MEMBER
// =============================================

router.post(
  "/workspace/:WSname/lock",
  authenticateToken,
  async (req, res) => {
    try {
      const result = await findAccessibleWorkspace(
        req.user.id,
        req.params.WSname
      );

      if (!result) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      clearWorkspaceUnlock(
        res,
        result.workspace._id
      );

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Workspace locked.",
      });
    } catch (error) {
      console.error("Lock workspace error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to lock workspace."
      );
    }
  }
);

// =============================================
// SET OR CHANGE WORKSPACE PASSWORD
// OWNER ONLY
// =============================================

router.post(
  "/workspace/:WSname/protection",
  authenticateToken,
  async (req, res) => {
    try {
      const workspace = await WS.findOne({
        uid: req.user.id,
        name: req.params.WSname,
      }).select(
        "+passwordHash +failedUnlockAttempts +unlockBlockedUntil"
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      const newPassword =
        typeof req.body?.newPassword === "string"
          ? req.body.newPassword
          : req.body?.password;

      const currentPassword = req.body?.currentPassword;

      if (workspace.isLocked) {
        if (!workspace.passwordHash) {
          return sendError(
            res,
            StatusCodes.CONFLICT,
            "Workspace password configuration is invalid."
          );
        }

        const verification = await verifyPasswordWithLockout(
          workspace,
          currentPassword
        );

        if (!verification.valid) {
          return sendError(
            res,
            verification.status || StatusCodes.UNAUTHORIZED,
            verification.message
          );
        }
      }

      const passwordHash =
        await hashWorkspacePassword(newPassword);

      workspace.passwordHash = passwordHash;
      workspace.isLocked = true;
      workspace.passwordChangedAt = new Date();

      workspace.failedUnlockAttempts = 0;
      workspace.unlockBlockedUntil = null;

      await workspace.save();

      clearWorkspaceUnlock(res, workspace._id);

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Workspace protection saved successfully.",
        data: {
          isLocked: true,
        },
      });
    } catch (error) {
      console.error(
        "Save workspace protection error:",
        error
      );

      return sendError(
        res,
        error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR,
        error.statusCode
          ? error.message
          : "Unable to save workspace protection."
      );
    }
  }
);

// =============================================
// REMOVE WORKSPACE PASSWORD
// OWNER ONLY
// =============================================

router.delete(
  "/workspace/:WSname/protection",
  authenticateToken,
  async (req, res) => {
    try {
      const workspace = await WS.findOne({
        uid: req.user.id,
        name: req.params.WSname,
      }).select(
        "+passwordHash +failedUnlockAttempts +unlockBlockedUntil"
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you are not its owner."
        );
      }

      if (!workspace.isLocked || !workspace.passwordHash) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "Workspace protection is not enabled."
        );
      }

      const verification = await verifyPasswordWithLockout(
        workspace,
        req.body?.currentPassword
      );

      if (!verification.valid) {
        return sendError(
          res,
          verification.status || StatusCodes.UNAUTHORIZED,
          verification.message
        );
      }

      workspace.isLocked = false;
      workspace.passwordHash = undefined;
      workspace.passwordChangedAt = new Date();

      workspace.failedUnlockAttempts = 0;
      workspace.unlockBlockedUntil = null;

      await workspace.save();

      clearWorkspaceUnlock(res, workspace._id);

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Workspace protection removed.",
        data: {
          isLocked: false,
        },
      });
    } catch (error) {
      console.error(
        "Remove workspace protection error:",
        error
      );

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to remove workspace protection."
      );
    }
  }
);

// =============================================
// GET SINGLE WORKSPACE
// OWNER + MEMBER
// =============================================

router.get(
  "/workspace/:WSname",
  authenticateToken,
  async (req, res) => {
    try {
      const result = await findAccessibleWorkspace(
        req.user.id,
        req.params.WSname
      );

      if (!result) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      const { workspace, access } = result;

      if (
        !(await requireWorkspaceUnlock(
          req,
          res,
          workspace,
          req.user.id
        ))
      ) {
        return;
      }

      const now = new Date();

      const memberCount = getMemberCount(workspace);

      // Only workspace owners should receive invitation counts.
      const pendingInvitationCount = access.isOwner
        ? getPendingInvitationCount(workspace, now)
        : 0;

      const safeWorkspace = workspace.toObject();

      delete safeWorkspace.passwordHash;
      delete safeWorkspace.failedUnlockAttempts;
      delete safeWorkspace.unlockBlockedUntil;

      // Never expose invitation tokens or private invitation data.
      delete safeWorkspace.invitations;

      const owner = await user
        .findById(workspace.uid)
        .select("username name")
        .lean();

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Workspace retrieved.",
        data: {
          ...safeWorkspace,

          memberCount,
          pendingInvitationCount,

          role: access.role,
          isOwner: access.isOwner,
          permissions: access.permissions,

          owner: owner
            ? {
                username: owner.username || "",
                name: owner.name || "",
              }
            : null,
        },
      });
    } catch (error) {
      console.error("Get workspace error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to retrieve workspace."
      );
    }
  }
);

// =============================================
// EXPORT ROUTER
// =============================================

module.exports = router;
