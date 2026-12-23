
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
const path = require("path");
const AWS = require("aws-sdk");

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
// HELPER FUNCTIONS
// ---------------------------------------------

// Delete a local temporary file safely.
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

// Delete multiple images from S3 and verify the result.
const deleteS3Images = async (filenames = []) => {
  if (!filenames.length) return;

  // S3 DeleteObjects supports up to 1000 objects per request.
  for (let i = 0; i < filenames.length; i += 1000) {
    const batch = filenames.slice(i, i + 1000);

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

// Delete a single image from S3.
const deleteS3Image = async (filename) => {
  return deleteS3Images([filename]);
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

  // 1. Authenticate the user.
  authenticateToken,

  // 2. Multer: receive and temporarily store the image.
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

  // 3. Sharp: verify actual image contents and re-encode.
  validateImage,

  // 4. Upload the verified image to AWS S3.
  async (req, res) => {
    let uploadedToS3 = false;
    let workspaceUpdated = false;
    let imageName = null;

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

      // Find only the workspace belonging to the logged-in user.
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

      const currentUser = await user.findById(req.user.id);

      if (!currentUser) {
        return res.status(StatusCodes.NOT_FOUND).json({
          message: "User account not found.",
          success: false,
        });
      }

      // Multer generates a unique filename.
      imageName = req.file.filename;

      const newImage = {
        name: imageName,
        uploadedAt: new Date(),
        size: (req.file.size / (1024 * 1024)).toFixed(2),
      };

      // Upload the verified image to S3.
      const uploadResult = await s3
        .upload({
          Bucket: BUCKET_NAME,
          Key: imageName,
          Body: require("fs").createReadStream(req.file.path),
          ContentType: req.file.mimetype,
        })
        .promise();

      uploadedToS3 = true;

      // Save image information in the workspace.
      workspace.images.push(newImage);
      await workspace.save();

      workspaceUpdated = true;

      // Update user dashboard statistics.
      currentUser.img_count = (currentUser.img_count || 0) + 1;

      if (!Array.isArray(currentUser.recent)) {
        currentUser.recent = [];
      }

      currentUser.recent.push(newImage);

      if (currentUser.recent.length > 5) {
        currentUser.recent = currentUser.recent.slice(-5);
      }

      await currentUser.save();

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

      // Roll back workspace image if it was already saved.
      if (workspaceUpdated && imageName) {
        try {
          await WS.updateOne(
            {
              uid: req.user.id,
              name: req.body.WSname,
            },
            {
              $pull: {
                images: {
                  name: imageName,
                },
              },
            }
          );
        } catch (rollbackError) {
          console.error("Workspace rollback failed:", rollbackError);
        }
      }

      // Remove uploaded S3 object if database operation failed.
      if (uploadedToS3 && imageName) {
        try {
          await deleteS3Image(imageName);
        } catch (rollbackError) {
          console.error("S3 rollback failed:", rollbackError);
        }
      }

      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        message: error.message || "Image upload failed.",
        success: false,
      });
    } finally {
      // Always remove the local temporary image.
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

    const imageNames = workspace.images.map((image) => image.name);

    // First delete all workspace images from S3.
    // If S3 deletion fails, preserve the workspace in MongoDB.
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

    // Delete workspace from MongoDB after S3 cleanup succeeds.
    const deleteResult = await WS.deleteOne({
      _id: workspace._id,
      uid: req.user.id,
    });

    if (deleteResult.deletedCount !== 1) {
      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        message: "Images were deleted, but workspace removal failed.",
        success: false,
      });
    }

    // Update user statistics.
    const currentUser = await user.findById(req.user.id);

    if (currentUser) {
      currentUser.recent = (currentUser.recent || []).filter(
        (image) => !imageNames.includes(image.name)
      );

      currentUser.img_count = Math.max(
        0,
        (currentUser.img_count || 0) - imageNames.length
      );

      await currentUser.save();
    }

    return res.status(StatusCodes.OK).json({
      message: "Workspace and all associated images deleted successfully.",
      deletedImages: imageNames.length,
      success: true,
    });
  } catch (error) {
    console.error("Delete workspace error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: "Unable to delete workspace.",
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

      const imageExists = workspace.images.some(
        (image) => image.name === picName
      );

      if (!imageExists) {
        return res.status(StatusCodes.NOT_FOUND).json({
          message: "Image not found in workspace.",
          success: false,
        });
      }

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
        (image) => image.name !== picName
      );

      await workspace.save();

      // Update user statistics.
      const currentUser = await user.findById(req.user.id);

      if (currentUser) {
        currentUser.recent = (currentUser.recent || []).filter(
          (image) => image.name !== picName
        );

        currentUser.img_count = Math.max(
          0,
          (currentUser.img_count || 0) - 1
        );

        await currentUser.save();
      }

      return res.status(StatusCodes.OK).json({
        message: "Image and its S3 object deleted successfully.",
        success: true,
      });
    } catch (error) {
      console.error("Delete image error:", error);

      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        message: "Unable to delete image.",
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
      "username img_count recent"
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

    return res.status(StatusCodes.OK).json({
      message: "Dashboard data retrieved.",
      data: {
        username: currentUser.username,
        noOfWS: workspaceCount,
        noOfImg: currentUser.img_count || 0,
        recent: recentImages,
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
