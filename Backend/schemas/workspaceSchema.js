
const mongoose = require("mongoose");

const Schema = mongoose.Schema;

// =============================================
// WORKSPACE MEMBER
// =============================================

const WorkspaceMemberSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },

    role: {
      type: String,
      enum: ["viewer", "editor"],
      default: "viewer",
      required: true,
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

// =============================================
// WORKSPACE INVITATION
// =============================================

const WorkspaceInvitationSchema = new Schema(
  {
    invitee: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },

    role: {
      type: String,
      enum: ["viewer", "editor"],
      default: "viewer",
      required: true,
    },

    tokenHash: {
      type: String,
      required: true,
      select: false,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "rejected",
        "revoked",
        "expired",
      ],
      default: "pending",
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    respondedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// =============================================
// WORKSPACE IMAGE
// =============================================

const WorkspaceImageSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
    },

    uploadedAt: {
      type: Date,
      default: Date.now,
    },

    size: {
      type: String,
      default: "0 B",
    },

    sizeBytes: {
      type: Number,
      default: 0,
    },

    // Storage usage belongs to the original uploader.
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "users",
      default: null,
    },
  },
  { _id: true }
);

// =============================================
// WORKSPACE
// =============================================

const WorkspaceSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    // Workspace owner.
    uid: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
      index: true,
    },

    images: {
      type: [WorkspaceImageSchema],
      default: [],
    },

    // Accepted workspace members.
    members: {
      type: [WorkspaceMemberSchema],
      default: [],
    },

    // Invitations are restricted to existing accounts.
    invitations: {
      type: [WorkspaceInvitationSchema],
      default: [],
    },

    // =========================================
    // WORKSPACE PASSWORD PROTECTION
    // =========================================

    isLocked: {
      type: Boolean,
      default: false,
    },

    passwordHash: {
      type: String,
      select: false,
      default: undefined,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    failedUnlockAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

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

// =============================================
// INDEXES
// =============================================

// Workspace names are unique per owner.
WorkspaceSchema.index(
  { uid: 1, name: 1 },
  { unique: true }
);

// Find workspaces shared with a user.
WorkspaceSchema.index({
  "members.user": 1,
});

// Find invitations belonging to a user.
WorkspaceSchema.index({
  "invitations.invitee": 1,
  "invitations.status": 1,
});

// Find pending invitations by expiry.
WorkspaceSchema.index({
  "invitations.status": 1,
  "invitations.expiresAt": 1,
});

// =============================================
// MODEL
// =============================================

module.exports = mongoose.model(
  "workspaces",
  WorkspaceSchema
);
