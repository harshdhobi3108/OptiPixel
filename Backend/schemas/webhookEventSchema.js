
const mongoose = require("mongoose");

const WebhookEventSchema = new mongoose.Schema(
  {
    // Unique Razorpay event ID.
    // Prevents the same webhook from being processed twice.
    eventId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },

    // Event name from Razorpay.
    event: {
      type: String,
      required: true,
      trim: true,
    },

    // Razorpay subscription associated with this event.
    subscriptionId: {
      type: String,
      default: null,
      index: true,
    },

    // Razorpay payment associated with this event.
    paymentId: {
      type: String,
      default: null,
      index: true,
    },

    // Processing status.
    status: {
      type: String,
      enum: ["processing", "processed", "failed"],
      default: "processing",
      index: true,
    },

    // Number of processing attempts.
    attempts: {
      type: Number,
      default: 1,
      min: 1,
    },

    // Error information for debugging.
    errorMessage: {
      type: String,
      default: null,
    },

    // When processing completed.
    processedAt: {
      type: Date,
      default: null,
    },

    // Optional raw event payload for local debugging.
    // Avoid storing sensitive payment information unnecessarily.
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

// Keep webhook event IDs unique.
WebhookEventSchema.index(
  { eventId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "WebhookEvent",
  WebhookEventSchema
);
