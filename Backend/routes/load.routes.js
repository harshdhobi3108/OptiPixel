
const express = require("express");
const path = require("path");
const { StatusCodes } = require("http-status-codes");
const AWS = require("aws-sdk");
const sharp = require("sharp");

const authenticateToken = require("../middleware/authenticateToken");
const WS = require("../schemas/workspaceSchema");

const {
  requireWorkspaceUnlock,
} = require("../middleware/workspaceProtection");

const {
  getWorkspaceAccess,
} = require("../middleware/workspaceAccess");

const router = express.Router();

// =============================================
// AWS S3 CONFIGURATION
// =============================================

const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET;

// =============================================
// IMAGE FORMATS
// =============================================

const SUPPORTED_FORMATS = {
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "png",
  webp: "webp",
  avif: "avif",
};

const CONTENT_TYPES = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

// =============================================
// ERROR RESPONSE
// =============================================

const sendError = (res, status, message) => {
  return res.status(status).json({
    success: false,
    message,
  });
};

// =============================================
// SECURITY HEADERS
// =============================================

const preventCaching = (_req, res, next) => {
  res.set({
    "Cache-Control":
      "private, no-store, no-cache, must-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
    "X-Content-Type-Options": "nosniff",
    Vary: "Cookie",
  });

  next();
};

// =============================================
// VALIDATE IMAGE FILENAME
// =============================================

const isValidImageName = (img) => {
  return (
    typeof img === "string" &&
    img.length > 0 &&
    img.length <= 255 &&
    img === path.basename(img) &&
    !img.includes("..") &&
    !img.includes("/") &&
    !img.includes("\\") &&
    !/[\x00-\x1F]/.test(img)
  );
};

// =============================================
// SECURE IMAGE DELIVERY
// =============================================

router.get(
  "/:img",
  preventCaching,
  authenticateToken,
  async (req, res) => {
    try {
      const img = req.params.img;
      const { w, h, f } = req.query;

      // =========================================
      // CHECK STORAGE CONFIGURATION
      // =========================================

      if (
        !BUCKET_NAME ||
        !process.env.AWS_ACCESS_KEY_ID ||
        !process.env.AWS_SECRET_ACCESS_KEY ||
        !process.env.AWS_REGION
      ) {
        return sendError(
          res,
          StatusCodes.INTERNAL_SERVER_ERROR,
          "Image storage is not configured."
        );
      }

      // =========================================
      // VALIDATE IMAGE FILENAME
      // =========================================

      if (!isValidImageName(img)) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid image filename."
        );
      }

      // =========================================
      // VALIDATE IMAGE DIMENSIONS
      // =========================================

      const width =
        w === undefined ? null : Number(w);

      const height =
        h === undefined ? null : Number(h);

      if (
        (width !== null &&
          (!Number.isInteger(width) ||
            width < 1 ||
            width > 4096)) ||
        (height !== null &&
          (!Number.isInteger(height) ||
            height < 1 ||
            height > 4096))
      ) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Invalid image dimensions."
        );
      }

      // =========================================
      // VALIDATE OUTPUT FORMAT
      // =========================================

      const requestedFormat = f
        ? String(f).toLowerCase()
        : "jpeg";

      const outputFormat =
        SUPPORTED_FORMATS[requestedFormat];

      if (!outputFormat) {
        return sendError(
          res,
          StatusCodes.BAD_REQUEST,
          "Unsupported image format."
        );
      }

      // =========================================
      // FIND ACCESSIBLE WORKSPACE
      // =========================================

      const workspace = await WS.findOne({
        "images.name": img,
        $or: [
          { uid: req.user.id },
          { "members.user": req.user.id },
        ],
      }).select(
        "uid members images isLocked passwordChangedAt"
      );

      if (!workspace) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Image not found."
        );
      }

      // =========================================
      // VERIFY IMAGE EXISTS IN WORKSPACE
      // =========================================

      const imageMetadata = workspace.images.find(
        (image) => image.name === img
      );

      if (!imageMetadata) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Image not found."
        );
      }

      // =========================================
      // VERIFY OWNER OR MEMBER PERMISSIONS
      // =========================================

      const access = getWorkspaceAccess(
        workspace,
        req.user.id
      );

      if (
        !access ||
        !access.permissions.includes("view")
      ) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "You do not have access to this image."
        );
      }

      // =========================================
      // VERIFY PER-USER WORKSPACE UNLOCK
      // =========================================

      const unlocked = await requireWorkspaceUnlock(
        req,
        res,
        workspace,
        req.user.id
      );

      if (!unlocked) {
        return;
      }

      // =========================================
      // FETCH IMAGE FROM PRIVATE S3 STORAGE
      // =========================================

      const s3Response = await s3
        .getObject({
          Bucket: BUCKET_NAME,
          Key: img,
        })
        .promise();

      if (!s3Response.Body) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Image not found in storage."
        );
      }

      // =========================================
      // PROCESS IMAGE USING SHARP
      // =========================================

      let image = sharp(s3Response.Body, {
        failOn: "error",
        limitInputPixels: 25000000,
      });

      if (width !== null || height !== null) {
        image = image.resize({
          width: width || undefined,
          height: height || undefined,
          fit: "inside",
          withoutEnlargement: true,
        });
      }

      const processedBuffer = await image
        .toFormat(outputFormat, {
          quality: 80,
        })
        .toBuffer();

      // =========================================
      // SEND SECURE IMAGE RESPONSE
      // =========================================

      res.set({
        "Content-Type": CONTENT_TYPES[outputFormat],
        "Content-Length": processedBuffer.length,
        "Cache-Control":
          "private, no-store, no-cache, must-revalidate, max-age=0",
        Pragma: "no-cache",
        Expires: "0",
        "X-Content-Type-Options": "nosniff",
        Vary: "Cookie",
      });

      return res
        .status(StatusCodes.OK)
        .send(processedBuffer);
    } catch (error) {
      console.error("Secure image processing error:", {
        message: error.message,
        code: error.code,
        statusCode: error.statusCode,
      });

      // =========================================
      // S3 NOT FOUND
      // =========================================

      if (
        error.code === "NoSuchKey" ||
        error.code === "NotFound" ||
        error.statusCode === 404
      ) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Image not found in storage."
        );
      }

      // =========================================
      // S3 ACCESS ERRORS
      // =========================================

      if (
        error.code === "AccessDenied" ||
        error.code === "InvalidAccessKeyId" ||
        error.code === "SignatureDoesNotMatch"
      ) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "Unable to access image storage."
        );
      }

      // =========================================
      // INVALID IMAGE DATA
      // =========================================

      if (
        error.message?.includes("Input buffer") ||
        error.message?.includes("unsupported image format") ||
        error.message?.includes("Corrupt") ||
        error.message?.includes("pixel limit")
      ) {
        return sendError(
          res,
          StatusCodes.UNPROCESSABLE_ENTITY,
          "The stored image could not be processed."
        );
      }

      // =========================================
      // INTERNAL SERVER ERROR
      // =========================================

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Error processing image."
      );
    }
  }
);

module.exports = router;
