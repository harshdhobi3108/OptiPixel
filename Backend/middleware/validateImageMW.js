
const sharp = require("sharp");
const fs = require("fs/promises");
const path = require("path");

const allowedFormats = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};

const validateImage = async (req, res, next) => {
  if (!req.file) {
    return next();
  }

  const originalPath = req.file.path;
  let temporaryPath = null;

  try {
    const expectedFormat = allowedFormats[req.file.mimetype];

    if (!expectedFormat) {
      throw new Error("Unsupported image format.");
    }

    // Read the actual image format from its binary contents.
    const metadata = await sharp(originalPath, {
      failOn: "error",
      limitInputPixels: 25_000_000,
    }).metadata();

    // Compare the real format against the declared MIME type.
    if (metadata.format !== expectedFormat) {
      throw new Error(
        "The uploaded file does not match its declared image format."
      );
    }

    if (!metadata.width || !metadata.height) {
      throw new Error("Invalid image dimensions.");
    }

    // Fully decode and re-encode the image.
    // This also removes potentially dangerous trailing file content.
    temporaryPath = path.join(
      path.dirname(originalPath),
      `${path.basename(originalPath)}.validated.${expectedFormat === "jpeg" ? "jpg" : expectedFormat}`
    );

    const image = sharp(originalPath, {
      failOn: "error",
      limitInputPixels: 25_000_000,
    }).rotate();

    if (expectedFormat === "jpeg") {
      await image.jpeg({ quality: 90 }).toFile(temporaryPath);
    } else if (expectedFormat === "png") {
      await image.png({ compressionLevel: 8 }).toFile(temporaryPath);
    } else if (expectedFormat === "webp") {
      await image.webp({ quality: 90 }).toFile(temporaryPath);
    }

    // Replace the original temporary file with the verified image.
    await fs.rename(temporaryPath, originalPath);
    temporaryPath = null;

    // Update size after image re-encoding.
    const stats = await fs.stat(originalPath);
    req.file.size = stats.size;

    next();
  } catch (error) {
    console.error("Image validation failed:", error.message);

    // Clean up both temporary files if validation fails.
    if (temporaryPath) {
      await fs.unlink(temporaryPath).catch(() => {});
    }

    await fs.unlink(originalPath).catch(() => {});

    return res.status(400).json({
      message:
        error.message || "Invalid or corrupted image. Please upload a valid image.",
      success: false,
    });
  }
};

module.exports = validateImage;
