
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const compression = require("compression");
const cookieParser = require("cookie-parser");

const app = express();
const PORT = process.env.PORT || 4000;

// =============================================
// DATABASE CONNECTION
// VERCEL SERVERLESS + LOCAL DEVELOPMENT
// =============================================

let mongoConnectionPromise = null;

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from environment variables.");
  }

  // Reuse an existing active connection.
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Reset a stale connection promise.
  if (mongoose.connection.readyState === 0) {
    mongoConnectionPromise = null;
  }

  // Reuse an ongoing connection attempt.
  if (!mongoConnectionPromise) {
    mongoConnectionPromise = mongoose
      .connect(process.env.MONGODB_URI)
      .then(() => {
        console.log("MongoDB connected successfully.");
        return mongoose.connection;
      })
      .catch((error) => {
        mongoConnectionPromise = null;
        console.error("MongoDB connection failed:", error.message);
        throw error;
      });
  }

  return mongoConnectionPromise;
};

// =============================================
// ROUTES
// =============================================

const userRoutes = require("./routes/user.routes");
const loadRoutes = require("./routes/load.routes");
const picRoutes = require("./routes/pics.routes");
const verifyRoutes = require("./routes/verify.routes");
const subscriptionRoutes = require("./routes/subscription.routes");
const subscriptionWebhookRoutes = require("./routes/subscriptionWebhook.routes");
const workspaceSharingRoutes = require("./routes/workspaceSharing.routes");

// =============================================
// FRONTEND CORS CONFIGURATION
// =============================================

const allowedOrigins = (
  process.env.FRONTEND_URL || "http://localhost:3000"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// =============================================
// CORS MIDDLEWARE
// =============================================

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

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Workspace-Name",
    ],
  })
);

// =============================================
// DATABASE CONNECTION MIDDLEWARE
// Connect before handling API requests.
// Reuses connection in warm serverless instances.
// =============================================

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database middleware error:", error.message);

    return res.status(503).json({
      success: false,
      message: "Database connection unavailable. Please try again.",
    });
  }
});

// =============================================
// RAZORPAY WEBHOOK
// IMPORTANT: MUST BE BEFORE express.json()
// =============================================

app.use(
  "/subscriptions/webhook",
  express.raw({ type: "application/json" }),
  subscriptionWebhookRoutes
);

// =============================================
// GLOBAL MIDDLEWARE
// =============================================

app.use(express.json());
app.use(cookieParser());
app.use(compression());

// =============================================
// ROUTE REGISTRATION
// =============================================

app.use("/", userRoutes);
app.use("/load", loadRoutes);
app.use("/pic", picRoutes);
app.use("/verify", verifyRoutes);
app.use("/subscriptions", subscriptionRoutes);
app.use("/sharing", workspaceSharingRoutes);

// =============================================
// HEALTH CHECK
// =============================================

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "OptiPixel backend is running.",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected",
    environment: process.env.NODE_ENV || "development",
  });
});

// =============================================
// 404 HANDLER
// =============================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// =============================================
// GLOBAL ERROR HANDLER
// =============================================

app.use((error, req, res, next) => {
  console.error("Backend error:", error);

  if (res.headersSent) {
    return next(error);
  }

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

// =============================================
// LOCAL DEVELOPMENT SERVER
// VERCEL USES THE EXPORTED APP.
// =============================================

if (require.main === module) {
  const startServer = async () => {
    try {
      await connectDB();

      app.listen(PORT, () => {
        console.log(`OptiPixel backend running on port ${PORT}`);
        console.log("Allowed frontend origins:", allowedOrigins);
        console.log("Razorpay webhook route registered.");
        console.log("Workspace sharing routes registered.");
      });
    } catch (error) {
      console.error("Backend startup failed:", error.message);
      process.exit(1);
    }
  };

  startServer();
}

// =============================================
// EXPORT EXPRESS APP FOR VERCEL
// =============================================

module.exports = app;
