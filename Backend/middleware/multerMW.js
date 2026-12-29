
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

// ---------------------------------------------
// TEMPORARY UPLOAD DIRECTORY
// ---------------------------------------------

// Vercel serverless supports temporary files inside /tmp.
// Locally, this also works without changing the upload flow.

const uploadDirectory = path.join(
  os.tmpdir(),
  "optipixel-uploads"
);

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

// ---------------------------------------------
// ALLOWED IMAGE TYPES
// ---------------------------------------------

const allowedMimeTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// ---------------------------------------------
// STORAGE CONFIGURATION
// ---------------------------------------------

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = allowedMimeTypes[file.mimetype];

    if (!extension) {
      return cb(new Error("Unsupported image format."));
    }

    const uniqueName = `${crypto.randomUUID()}${extension}`;

    cb(null, uniqueName);
  },
});

// ---------------------------------------------
// FILE VALIDATION
// ---------------------------------------------

const fileFilter = (req, file, cb) => {
  if (!allowedMimeTypes[file.mimetype]) {
    return cb(
      new Error("Only JPG, JPEG, PNG and WebP images are allowed.")
    );
  }

  cb(null, true);
};

// ---------------------------------------------
// MULTER CONFIGURATION
// ---------------------------------------------

const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 10,
    parts: 11,
  },
});

module.exports = upload;
