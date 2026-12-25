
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
// FILE CLEANUP
// =============================================

const removeLocalFile = async (filename) => {
  if (!filename) return;

  try {
    await fs.unlink(path.join(UPLOAD_DIRECTORY, filename));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Local file cleanup failed:", error.message);
    }
  }
};

// =============================================
// S3 DELETE HELPERS
// =============================================

const deleteS3Images = async (filenames = []) => {
  const uniqueFilenames = [...new Set(filenames)].filter(Boolean);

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

// =============================================
// WORKSPACE LOOKUP
// =============================================

const findOwnedWorkspace = async (userId, workspaceName) => {
  return WS.findOne({
    uid: userId,
    name: workspaceName,
  });
};

const getWorkspaceImageNames = (workspace) => {
  return (workspace.images || [])
    .map((image) =>
      typeof image === "string" ? image : image?.name
    )
    .filter(Boolean);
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
      (workspace.unlockBlockedUntil.getTime() - now.getTime()) /
        1000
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

router.post("/addWS", authenticateToken, async (req, res) => {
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
});

// =============================================
// UPLOAD IMAGE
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

      const workspace = await findOwnedWorkspace(
        req.user.id,
        workspaceName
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
          removeLocalFile(req.file.filename).catch((cleanupError) => {
            console.error(
              "Temporary upload cleanup failed:",
              cleanupError.message
            );
          });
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

      workspace = await WS.findOne({
        _id: req.authorizedWorkspaceId,
        uid: req.user.id,
        name: workspaceName,
      });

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

      workspace.images.push(newImage);
      await workspace.save();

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
          await user.updateOne(
            { _id: req.user.id },
            {
              $inc: {
                img_count: -1,
              },
              $pull: {
                recent: {
                  name: imageName,
                },
              },
            }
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
              uid: req.user.id,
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

      const imageNames = getWorkspaceImageNames(workspace);

      let totalStorageBytes = 0;

      for (const image of workspace.images || []) {
        if (typeof image === "string") {
          const result = await s3
            .headObject({
              Bucket: BUCKET_NAME,
              Key: image,
            })
            .promise();

          totalStorageBytes += result.ContentLength || 0;
        } else {
          totalStorageBytes += await getImageSizeBytes(image);
        }
      }

      try {
        await deleteS3Images(imageNames);
      } catch (s3Error) {
        console.error("Workspace S3 cleanup failed:", s3Error);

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

      await user.updateOne(
        { _id: req.user.id },
        [
          {
            $set: {
              storageUsedBytes: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ["$storageUsedBytes", 0] },
                      totalStorageBytes,
                    ],
                  },
                ],
              },

              img_count: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ["$img_count", 0] },
                      imageNames.length,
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
                          imageNames,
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

      clearWorkspaceUnlock(res, workspace._id);

      return res.status(StatusCodes.OK).json({
        message:
          "Workspace and all associated images deleted successfully.",
        deletedImages: imageNames.length,
        releasedStorageBytes: totalStorageBytes,
        releasedStorage: formatStorage(totalStorageBytes),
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
// =============================================

router.delete(
  "/delPic/:WSname/:picName",
  authenticateToken,
  async (req, res) => {
    try {
      const { WSname, picName } = req.params;

      const workspace = await findOwnedWorkspace(
        req.user.id,
        WSname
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

      try {
        await deleteS3Image(picName);
      } catch (s3Error) {
        console.error("S3 image deletion failed:", s3Error);

        return sendError(
          res,
          StatusCodes.BAD_GATEWAY,
          "Unable to delete image from storage."
        );
      }

      workspace.images = workspace.images.filter(
        (item) =>
          (typeof item === "string" ? item : item?.name) !==
          picName
      );

      await workspace.save();

      await user.updateOne(
        { _id: req.user.id },
        [
          {
            $set: {
              storageUsedBytes: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ["$storageUsedBytes", 0] },
                      imageSizeBytes,
                    ],
                  },
                ],
              },

              img_count: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ["$img_count", 0] },
                      1,
                    ],
                  },
                ],
              },

              recent: {
                $filter: {
                  input: { $ifNull: ["$recent", []] },
                  as: "image",
                  cond: {
                    $ne: ["$$image.name", picName],
                  },
                },
              },
            },
          },
        ]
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
        uid: req.user.id,
        isLocked: true,
      }).select("images");

      const lockedImageNames = new Set(
        lockedWorkspaces.flatMap((workspace) =>
          getWorkspaceImageNames(workspace)
        )
      );

      const recentImages = [...(currentUser.recent || [])]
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
// =============================================

router.get(
  "/workspace",
  authenticateToken,
  async (req, res) => {
    try {
      const workspaces = await WS.find({
        uid: req.user.id,
      })
        .select("name isLocked createdAt updatedAt images")
        .lean();

      const safeWorkspaces = workspaces.map((workspace) => ({
        _id: workspace._id,
        name: workspace.name,
        isLocked: Boolean(workspace.isLocked),
        imageCount: Array.isArray(workspace.images)
          ? workspace.images.length
          : 0,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
      }));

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
// =============================================

router.post(
  "/workspace/:WSname/unlock",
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
          "Workspace not found."
        );
      }

      if (!workspace.isLocked || !workspace.passwordHash) {
        return sendError(
          res,
          StatusCodes.CONFLICT,
          "This workspace is not password protected."
        );
      }

      const verification = await verifyPasswordWithLockout(
        workspace,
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
        workspace,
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
// =============================================

router.post(
  "/workspace/:WSname/lock",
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
          "Workspace not found."
        );
      }

      // Clear only this workspace's HttpOnly unlock cookie.
      // Do not change workspace.isLocked or its password.
      clearWorkspaceUnlock(res, workspace._id);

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
          "Workspace not found."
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
          "Workspace not found."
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
// =============================================

router.get(
  "/workspace/:WSname",
  authenticateToken,
  async (req, res) => {
    try {
      const workspace = await WS.findOne({
        uid: req.user.id,
        name: req.params.WSname,
      }).select(
        "-uid -__v -passwordHash -failedUnlockAttempts -unlockBlockedUntil"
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

      const safeWorkspace = workspace.toObject();

      delete safeWorkspace.passwordHash;
      delete safeWorkspace.failedUnlockAttempts;
      delete safeWorkspace.unlockBlockedUntil;

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Workspace retrieved.",
        data: safeWorkspace,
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
