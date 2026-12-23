
const express = require("express");
const path = require("path");
const { StatusCodes } = require("http-status-codes");
const AWS = require("aws-sdk");
const sharp = require("sharp");

const authenticateToken = require("../middleware/authenticateToken");
const WS = require("../schemas/workspaceSchema");

const router = express.Router();

// AWS S3 configuration
const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET;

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

// Apply private cache headers to every response.
const preventCaching = (req, res, next) => {
  res.set({
    "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
    "X-Content-Type-Options": "nosniff",
    Vary: "Cookie",
  });

  next();
};

// Secure image access
router.get("/:img", preventCaching, authenticateToken, async (req, res) => {
  try {
    const img = req.params.img;
    const { w, h, f } = req.query;

    // Validate S3 configuration
    if (!BUCKET_NAME) {
      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: "Image storage is not configured.",
      });
    }

    // Validate filename
    if (
      !img ||
      img !== path.basename(img) ||
      img.includes("..") ||
      img.includes("/") ||
      img.includes("\\")
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Invalid image filename.",
      });
    }

    // Verify image ownership
    const imageBelongsToUser = await WS.exists({
      uid: req.user.id,
      "images.name": img,
    });

    if (!imageBelongsToUser) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Image not found.",
      });
    }

    // Validate dimensions
    const width = w === undefined ? null : Number(w);
    const height = h === undefined ? null : Number(h);

    if (
      (width !== null &&
        (!Number.isInteger(width) || width < 1 || width > 4096)) ||
      (height !== null &&
        (!Number.isInteger(height) || height < 1 || height > 4096))
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Invalid image dimensions.",
      });
    }

    // Validate output format
    const requestedFormat = f
      ? String(f).toLowerCase()
      : "jpeg";

    const outputFormat = SUPPORTED_FORMATS[requestedFormat];

    if (!outputFormat) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Unsupported image format.",
      });
    }

    // Fetch from private S3 bucket
    const s3Response = await s3
      .getObject({
        Bucket: BUCKET_NAME,
        Key: img,
      })
      .promise();

    if (!s3Response.Body) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Image not found.",
      });
    }

    // Process image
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
      .toFormat(outputFormat, { quality: 80 })
      .toBuffer();

    res.set({
      "Content-Type": CONTENT_TYPES[outputFormat],
      "Content-Length": processedBuffer.length,
    });

    return res.status(StatusCodes.OK).send(processedBuffer);

  } catch (error) {
    console.error("Secure image processing error:", {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
    });

    if (
      error.code === "NoSuchKey" ||
      error.code === "NotFound" ||
      error.statusCode === 404
    ) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Image not found in storage.",
      });
    }

    if (
      error.code === "AccessDenied" ||
      error.code === "InvalidAccessKeyId" ||
      error.code === "SignatureDoesNotMatch"
    ) {
      return res.status(StatusCodes.FORBIDDEN).json({
        success: false,
        message: "Unable to access image storage.",
      });
    }

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Error processing image.",
    });
  }
});

module.exports = router;
