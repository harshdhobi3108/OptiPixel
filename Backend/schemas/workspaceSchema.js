
const mongoose = require("mongoose");

const Schema = mongoose.Schema;

const WorkspaceSchema = new Schema(
  {
    // ---------------------------------------------
    // WORKSPACE DETAILS
    // ---------------------------------------------

    name: {
      type: String,
      required: true,
      trim: true,
    },

    uid: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    images: {
      type: Array,
      default: [],
    },

    // ---------------------------------------------
    // WORKSPACE PASSWORD PROTECTION
    // ---------------------------------------------

    isLocked: {
      type: Boolean,
      default: false,
    },

    // Secure scrypt hash only. Never store plaintext passwords.
    passwordHash: {
      type: String,
      select: false,
      default: undefined,
    },

    // Invalidates previously issued unlock tokens after password changes.
    passwordChangedAt: {
      type: Date,
      default: null,
    },

    // Failed password attempts are hidden from normal queries.
    failedUnlockAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    // Temporary lockout after repeated incorrect passwords.
    unlockBlockedUntil: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

// ---------------------------------------------
// UNIQUE WORKSPACE NAME PER USER
// ---------------------------------------------

WorkspaceSchema.index(
  { uid: 1, name: 1 },
  { unique: true }
);

// ---------------------------------------------
// EXPORT MODEL
// ---------------------------------------------

module.exports = mongoose.model("workspaces", WorkspaceSchema);
