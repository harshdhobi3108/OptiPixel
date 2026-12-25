
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const compression = require("compression");
const cookieParser = require("cookie-parser");

const app = express();
const PORT = process.env.PORT || 4000;

// ---------------------------------------------
// ROUTES
// ---------------------------------------------

const userRoutes = require("./routes/user.routes");
const loadRoutes = require("./routes/load.routes");
const picRoutes = require("./routes/pics.routes");
const verifyRoutes = require("./routes/verify.routes");
const subscriptionRoutes = require("./routes/subscription.routes");
const subscriptionWebhookRoutes = require("./routes/subscriptionWebhook.routes");
const workspaceSharingRoutes = require("./routes/workspaceSharing.routes");

// ---------------------------------------------
// FRONTEND CORS CONFIGURATION
// ---------------------------------------------

const allowedOrigins = (
  process.env.FRONTEND_URL || "http://localhost:3000"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// ---------------------------------------------
// CORS MIDDLEWARE
// ---------------------------------------------

app.use(
  cors({
    origin: (origin, callback) => {
      const normalizedOrigin = origin
        ? origin.replace(/\/+$/, "")
        : null;

      if (
        !normalizedOrigin ||
        allowedOrigins.includes(normalizedOrigin)
      ) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS."));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Workspace-Name",
    ],
  })
);

// ---------------------------------------------
// RAZORPAY WEBHOOK
// IMPORTANT: MUST BE BEFORE express.json()
// ---------------------------------------------

app.use(
  "/subscriptions/webhook",
  express.raw({ type: "application/json" }),
  subscriptionWebhookRoutes
);

// ---------------------------------------------
// GLOBAL MIDDLEWARE
// ---------------------------------------------

app.use(express.json());
app.use(cookieParser());
app.use(compression());

// ---------------------------------------------
// ROUTE REGISTRATION
// ---------------------------------------------

app.use("/", userRoutes);
app.use("/load", loadRoutes);
app.use("/pic", picRoutes);
app.use("/verify", verifyRoutes);
app.use("/subscriptions", subscriptionRoutes);
app.use("/sharing", workspaceSharingRoutes);

// ---------------------------------------------
// HEALTH CHECK
// ---------------------------------------------

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "OptiPixel backend is running.",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected",
  });
});

// ---------------------------------------------
// ERROR HANDLER
// ---------------------------------------------

app.use((error, req, res, next) => {
  console.error("Backend error:", error.message);

  if (error.message === "Origin not allowed by CORS.") {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
    });
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

// ---------------------------------------------
// DATABASE + SERVER STARTUP
// ---------------------------------------------

const run = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from .env file");
    }

    if (!process.env.FRONTEND_URL) {
      console.warn(
        "FRONTEND_URL is not configured. Using localhost:3000."
      );
    }

    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      console.warn(
        "RAZORPAY_WEBHOOK_SECRET is missing. Webhook verification will fail."
      );
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected successfully");

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
      console.log("Allowed frontend origins:", allowedOrigins);
      console.log("Razorpay webhook route registered.");
      console.log("Workspace sharing routes registered.");
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
};

run();
