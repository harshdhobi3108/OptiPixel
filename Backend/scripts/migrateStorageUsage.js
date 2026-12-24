
require("dotenv").config();

const mongoose = require("mongoose");
const AWS = require("aws-sdk");

const User = require("../schemas/userSchema");
const Workspace = require("../schemas/workspaceSchema");

const STORAGE_LIMITS = {
  free: 500 * 1024 * 1024,
  pro: 5 * 1024 * 1024 * 1024,
  business: 20 * 1024 * 1024 * 1024,
};

const MONGO_URI =
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  process.env.MONGO_URL;

const BUCKET = process.env.AWS_S3_BUCKET;

if (!MONGO_URI) {
  throw new Error("Missing MongoDB connection string.");
}

if (!BUCKET) {
  throw new Error("Missing AWS_S3_BUCKET environment variable.");
}

const s3 = new AWS.S3({
  region: process.env.AWS_REGION,
});

async function getImageSize(image) {
  if (!image || !image.name) {
    throw new Error("An image record is missing its S3 image name.");
  }

  const result = await s3
    .headObject({
      Bucket: BUCKET,
      Key: image.name,
    })
    .promise();

  if (!Number.isFinite(result.ContentLength)) {
    throw new Error(`Could not determine size for ${image.name}`);
  }

  return result.ContentLength;
}

async function migrateUser(currentUser) {
  if (currentUser.storageUsageInitialized) {
    console.log(`SKIPPED: ${currentUser.email} is already migrated.`);
    return;
  }

  const workspaces = await Workspace.find({
    uid: currentUser._id,
  });

  let totalBytes = 0;
  const workspaceUpdates = [];

  for (const workspace of workspaces) {
    const updatedImages = [];

    for (const image of workspace.images || []) {
      const sizeBytes = await getImageSize(image);

      totalBytes += sizeBytes;

      updatedImages.push({
        ...(image.toObject ? image.toObject() : image),
        sizeBytes,
      });
    }

    workspaceUpdates.push({
      workspace,
      updatedImages,
    });
  }

  // Persist image sizes first. If anything fails, the user remains
  // uninitialized and this migration can safely be run again.
  for (const item of workspaceUpdates) {
    item.workspace.images = item.updatedImages;
    await item.workspace.save();
  }

  const plan = STORAGE_LIMITS[currentUser.plan]
    ? currentUser.plan
    : "free";

  currentUser.plan = plan;
  currentUser.storageLimitBytes = STORAGE_LIMITS[plan];
  currentUser.storageUsedBytes = totalBytes;
  currentUser.storageUsageInitialized = true;

  await currentUser.save();

  console.log(
    `MIGRATED: ${currentUser.email} | ` +
    `${(totalBytes / (1024 * 1024)).toFixed(2)} MB used`
  );
}

async function main() {
  await mongoose.connect(MONGO_URI);

  console.log("MongoDB connected.");
  console.log("Starting storage migration...");

  const users = await User.find({});

  let successful = 0;
  let failed = 0;

  for (const currentUser of users) {
    try {
      await migrateUser(currentUser);
      successful++;
    } catch (error) {
      failed++;

      console.error(
        `FAILED: ${currentUser.email}`,
        error.message
      );
    }
  }

  console.log("\nStorage migration finished.");
  console.log(`Successful/skipped: ${successful}`);
  console.log(`Failed: ${failed}`);

  await mongoose.disconnect();

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch(async (error) => {
  console.error("Migration stopped:", error);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
