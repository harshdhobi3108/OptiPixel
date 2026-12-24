
const express = require("express");
const user = require("../schemas/userSchema");
const WS = require("../schemas/workspaceSchema");
const authenticateToken = require("../middleware/authenticateToken");
const { StatusCodes } = require("http-status-codes");

const router = express.Router();

// ---------------------------------------------
// MIDDLEWARE IMPORTS
// ---------------------------------------------

const upload = require("../middleware/multerMW");
const validateImage = require("../middleware/validateImageMW");

// ---------------------------------------------
// REQUIRED MODULES
// ---------------------------------------------

const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");
const AWS = require("aws-sdk");

// ---------------------------------------------
// STORAGE PLAN CONFIGURATION
// ---------------------------------------------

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

// ---------------------------------------------
// AWS S3 CONFIGURATION
// ---------------------------------------------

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

// ---------------------------------------------
// HELPER: FORMAT STORAGE
// ---------------------------------------------

const formatStorage = (bytes = 0) => {
  const value = Math.max(0, Number(bytes) || 0);

  if (value >= GB) {
    return `${(value / GB).toFixed(2)} GB`;
  }

  return `${(value / MB).toFixed(2)} MB`;
};

// ---------------------------------------------
// HELPER: GET PLAN LIMIT
// ---------------------------------------------

const getPlanLimit = (plan) => {
  return STORAGE_LIMITS[plan] || STORAGE_LIMITS.free;
};

// ---------------------------------------------
// HELPER: GET STORAGE DETAILS
// ---------------------------------------------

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
            ((storageUsedBytes / storageLimitBytes) * 100).toFixed(2)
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

// ---------------------------------------------
// HELPER: REMOVE LOCAL TEMPORARY FILE
// ---------------------------------------------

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

// ---------------------------------------------
// HELPER: DELETE S3 IMAGES
// ---------------------------------------------

const deleteS3Images = async (filenames = []) => {
  const uniqueFilenames = [...new Set(filenames)];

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

    console.log(
      `Successfully processed ${batch.length} S3 image deletion(s).`
    );
  }
};

const deleteS3Image = async (filename) => {
  return deleteS3Images([filename]);
};

// ---------------------------------------------
// HELPER: GET EXACT IMAGE SIZE
// ---------------------------------------------

const getImageSizeBytes = async (image) => {
  // Use stored size only when it is a valid positive integer.
  // Explicit null/undefined values must use the S3 fallback.

  if (
    image.sizeBytes !== undefined &&
    image.sizeBytes !== null &&
    Number.isSafeInteger(Number(image.sizeBytes)) &&
    Number(image.sizeBytes) > 0
  ) {
    return Number(image.sizeBytes);
  }

  // Fallback for older image records.
  // Get the actual size from S3 instead of estimating from MB text.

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

// ---------------------------------------------
// HELPER: RELEASE RESERVED STORAGE
// ---------------------------------------------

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

// ---------------------------------------------
// HELPER: RESERVE STORAGE ATOMICALLY
// ---------------------------------------------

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

  const currentUser = await user.findById(userId).select(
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

  return {
    success: false,
    status: StatusCodes.PAYLOAD_TOO_LARGE,
    message:
      "Storage limit exceeded. Upgrade your plan to upload more images.",

    storage: {
      usedBytes: used,
      limitBytes: limit,
      remainingBytes: Math.max(0, limit - used),

      used: formatStorage(used),
      limit: formatStorage(limit),
      remaining: formatStorage(Math.max(0, limit - used)),

      plan: currentUser.plan || "free",
    },
  };
};

// ---------------------------------------------
// HELPER: UPDATE USER IMAGE STATISTICS
// ---------------------------------------------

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

// ---------------------------------------------
// ADD WORKSPACE
// ---------------------------------------------

router.post("/addWS", authenticateToken, async (req, res) => {
  try {
    const name = req.body.name?.trim();

    if (!name || name.length > 13) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        message: "Workspace name must be between 1 and 13 characters.",
        success: false,
      });
    }

    const existingWorkspace = await WS.findOne({
      uid: req.user.id,
      name,
    });

    if (existingWorkspace) {
      return res.status(StatusCodes.CONFLICT).json({
        message: "A workspace with this name already exists.",
        success: false,
      });
    }

    const workspace = await WS.create({
      name,
      uid: req.user.id,
      images: [],
    });

    return res.status(StatusCodes.CREATED).json({
      message: "Workspace added successfully!",
      data: workspace,
      success: true,
    });
  } catch (error) {
    console.error("Add workspace error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message,
      success: false,
    });
  }
});

// ---------------------------------------------
// UPLOAD IMAGE
// ---------------------------------------------

router.post(
  "/addPic",
  authenticateToken,

  // Multer upload
  (req, res, next) => {
    upload.single("image")(req, res, (error) => {
      if (error) {
        console.error("Multer upload error:", error.message);

        return res.status(StatusCodes.BAD_REQUEST).json({
          message: error.message || "Unable to process uploaded image.",
          success: false,
        });
      }

      next();
    });
  },

  // Sharp validation
  validateImage,

  // Upload handler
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
        return res.status(StatusCodes.BAD_REQUEST).json({
          message: "Please select an image to upload.",
          success: false,
        });
      }

      const WSname = req.body.WSname?.trim();

      if (!WSname) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          message: "Workspace name is required.",
          success: false,
        });
      }

      workspace = await WS.findOne({
        uid: req.user.id,
        name: WSname,
      });

      if (!workspace) {
        return res.status(StatusCodes.NOT_FOUND).json({
          message: "Workspace not found.",
          success: false,
        });
      }

      const currentUser = await user.findById(req.user.id);

      if (!currentUser) {
        return res.status(StatusCodes.NOT_FOUND).json({
          message: "User account not found.",
          success: false,
        });
      }

      if (currentUser.storageUsageInitialized !== true) {
        return res.status(StatusCodes.CONFLICT).json({
          message:
            "Storage initialization is incomplete. Please try again later.",
          success: false,
        });
      }

      // Actual file size AFTER Sharp re-encoding.
      fileSizeBytes = req.file.size;

      if (!Number.isSafeInteger(fileSizeBytes) || fileSizeBytes <= 0) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          message: "Invalid image size.",
          success: false,
        });
      }

      imageName = req.file.filename;

      // Reserve quota before uploading to S3.
      const reservation = await reserveStorage(
        req.user.id,
        fileSizeBytes
      );

      
      if (!reservation.success) {
        const statusCode =
          Number.isInteger(reservation.status) &&
          reservation.status >= 400 &&
          reservation.status <= 599
            ? reservation.status
            : StatusCodes.INTERNAL_SERVER_ERROR;

        return res.status(statusCode).json({
          success: false,
          message:
            reservation.message || "Unable to reserve storage for this image.",
          ...(reservation.storage && {
            storage: reservation.storage,
          }),
        });
      }

      storageReserved = true;

      const newImage = {
        name: imageName,
        uploadedAt: new Date(),
        size: (fileSizeBytes / MB).toFixed(2),
        sizeBytes: fileSizeBytes,
      };

      // Upload verified image to S3.
      const uploadResult = await s3
        .upload({
          Bucket: BUCKET_NAME,
          Key: imageName,
          Body: fsSync.createReadStream(req.file.path),
          ContentType: req.file.mimetype,
        })
        .promise();

      uploadedToS3 = true;

      // Save image metadata.
      workspace.images.push(newImage);
      await workspace.save();

      workspaceUpdated = true;

      // Update user dashboard statistics.
      const statsResult = await addUserImageStats(
        req.user.id,
        newImage
      );

      if (statsResult.modifiedCount !== 1) {
        throw new Error("Unable to update user image statistics.");
      }

      userStatsUpdated = true;

      console.log("STORAGE RESERVED:", {
        userId: req.user.id,
        uploadedBytes: fileSizeBytes,
        uploadedMB: (fileSizeBytes / MB).toFixed(2),
      });

      console.log("IMAGE UPLOAD SUCCESS:", imageName);

      return res.status(StatusCodes.OK).json({
        message: "Image uploaded successfully!",
        data: {
          image: newImage,
          location: uploadResult.Location,
        },
        success: true,
      });
    } catch (error) {
      console.error("Image upload error:", error);

      // Roll back user statistics if already updated.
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

      // Roll back workspace metadata.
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

            console.error(
              "Workspace metadata rollback did not complete."
            );
          }
        } catch (rollbackError) {
          reservationSafeToRelease = false;

          console.error(
            "Workspace rollback failed:",
            rollbackError
          );
        }
      }

      // Remove S3 object if it was uploaded.
      if (uploadedToS3 && imageName) {
        try {
          await deleteS3Image(imageName);
        } catch (rollbackError) {
          reservationSafeToRelease = false;

          console.error("S3 rollback failed:", rollbackError);
        }
      }

      // Release reservation only when rollback is safe.
      if (storageReserved && reservationSafeToRelease) {
        try {
          await releaseStorage(req.user.id, fileSizeBytes);
        } catch (rollbackError) {
          console.error(
            "Storage reservation rollback failed:",
            rollbackError
          );
        }
      }

      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        message: error.message || "Image upload failed.",
        success: false,
      });
    } finally {
      if (req.file) {
        await removeLocalFile(req.file.filename);
      }
    }
  }
);

// ---------------------------------------------
// DELETE WORKSPACE
// ---------------------------------------------

router.delete("/deleteWS/:WSname", authenticateToken, async (req, res) => {
  try {
    const WSname = req.params.WSname;

    const workspace = await WS.findOne({
      uid: req.user.id,
      name: WSname,
    });

    if (!workspace) {
      return res.status(StatusCodes.NOT_FOUND).json({
        message: "Workspace not found.",
        success: false,
      });
    }

    if (!Array.isArray(workspace.images)) {
      workspace.images = [];
    }

    const imageNames = workspace.images.map((image) => image.name);

    // Calculate exact storage before deleting S3 objects.
    let totalStorageBytes = 0;

    for (const image of workspace.images) {
      totalStorageBytes += await getImageSizeBytes(image);
    }

    // Delete S3 objects first.
    try {
      await deleteS3Images(imageNames);
    } catch (s3Error) {
      console.error("Workspace S3 cleanup failed:", s3Error);

      return res.status(StatusCodes.BAD_GATEWAY).json({
        message:
          "Unable to delete workspace images from storage. Workspace was not deleted.",
        success: false,
      });
    }

    // Delete workspace from MongoDB.
    const deleteResult = await WS.deleteOne({
      _id: workspace._id,
      uid: req.user.id,
    });

    if (deleteResult.deletedCount !== 1) {
      console.error(
        "S3 objects were deleted, but workspace removal failed."
      );

      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        message:
          "Images were deleted from S3, but workspace removal failed. Please contact support.",
        success: false,
      });
    }

    // Release storage and update statistics atomically.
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

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Unable to delete workspace.",
      success: false,
    });
  }
});

// ---------------------------------------------
// DELETE IMAGE
// ---------------------------------------------

router.delete(
  "/delPic/:WSname/:picName",
  authenticateToken,
  async (req, res) => {
    try {
      const { WSname, picName } = req.params;

      const workspace = await WS.findOne({
        uid: req.user.id,
        name: WSname,
      });

      if (!workspace) {
        return res.status(StatusCodes.NOT_FOUND).json({
          message: "Workspace not found.",
          success: false,
        });
      }

      const image = workspace.images.find(
        (item) => item.name === picName
      );

      if (!image) {
        return res.status(StatusCodes.NOT_FOUND).json({
          message: "Image not found in workspace.",
          success: false,
        });
      }

      const imageSizeBytes = await getImageSizeBytes(image);

      // Delete image from S3 first.
      try {
        await deleteS3Image(picName);
      } catch (s3Error) {
        console.error("S3 image deletion failed:", s3Error);

        return res.status(StatusCodes.BAD_GATEWAY).json({
          message: "Unable to delete image from storage.",
          success: false,
        });
      }

      // Remove image metadata from MongoDB.
      workspace.images = workspace.images.filter(
        (item) => item.name !== picName
      );

      await workspace.save();

      // Update storage and user statistics.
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

      console.log("IMAGE STORAGE RELEASED:", {
        image: picName,
        releasedBytes: imageSizeBytes,
        releasedMB: (imageSizeBytes / MB).toFixed(2),
      });

      return res.status(StatusCodes.OK).json({
        message: "Image and its S3 object deleted successfully.",
        releasedStorageBytes: imageSizeBytes,
        releasedStorage: formatStorage(imageSizeBytes),
        success: true,
      });
    } catch (error) {
      console.error("Delete image error:", error);

      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        message: error.message || "Unable to delete image.",
        success: false,
      });
    }
  }
);

// ---------------------------------------------
// EDIT WORKSPACE
// ---------------------------------------------

router.patch("/editWS", authenticateToken, async (req, res) => {
  try {
    const { name, newName } = req.body;

    if (
      !name ||
      !newName ||
      newName.trim().length === 0 ||
      newName.trim().length > 13
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        message: "Please provide a valid workspace name.",
        success: false,
      });
    }

    const workspace = await WS.findOne({
      uid: req.user.id,
      name,
    });

    if (!workspace) {
      return res.status(StatusCodes.NOT_FOUND).json({
        message: "Workspace not found.",
        success: false,
      });
    }

    const duplicate = await WS.findOne({
      uid: req.user.id,
      name: newName.trim(),
    });

    if (duplicate) {
      return res.status(StatusCodes.CONFLICT).json({
        message: "A workspace with this name already exists.",
        success: false,
      });
    }

    workspace.name = newName.trim();
    await workspace.save();

    return res.status(StatusCodes.OK).json({
      message: "Workspace updated successfully.",
      success: true,
    });
  } catch (error) {
    console.error("Edit workspace error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message,
      success: false,
    });
  }
});

// ---------------------------------------------
// DASHBOARD
// ---------------------------------------------

router.get("/dashboard", authenticateToken, async (req, res) => {
  try {
    const currentUser = await user.findById(req.user.id).select(
      "username img_count recent plan storageLimitBytes storageUsedBytes storageUsageInitialized subscription"
    );

    if (!currentUser) {
      return res.status(StatusCodes.NOT_FOUND).json({
        message: "User not found.",
        success: false,
      });
    }

    const workspaceCount = await WS.countDocuments({
      uid: req.user.id,
    });

    const recentImages = [...(currentUser.recent || [])].reverse();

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

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message,
      success: false,
    });
  }
});

// ---------------------------------------------
// GET ALL WORKSPACES
// ---------------------------------------------

router.get("/workspace", authenticateToken, async (req, res) => {
  try {
    const workspaces = await WS.find({
      uid: req.user.id,
    }).select("-uid -__v");

    return res.status(StatusCodes.OK).json({
      message: "Workspaces retrieved.",
      data: workspaces,
      success: true,
    });
  } catch (error) {
    console.error("Get workspaces error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message,
      success: false,
    });
  }
});

// ---------------------------------------------
// GET SINGLE WORKSPACE
// ---------------------------------------------

router.get("/workspace/:WSname", authenticateToken, async (req, res) => {
  try {
    const workspace = await WS.findOne({
      uid: req.user.id,
      name: req.params.WSname,
    }).select("-uid -__v");

    if (!workspace) {
      return res.status(StatusCodes.NOT_FOUND).json({
        message: "Workspace not found.",
        success: false,
      });
    }

    return res.status(StatusCodes.OK).json({
      message: "Workspace retrieved.",
      data: workspace,
      success: true,
    });
  } catch (error) {
    console.error("Get workspace error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message,
      success: false,
    });
  }
});

// ---------------------------------------------
// EXPORT ROUTER
// ---------------------------------------------

module.exports = router;
