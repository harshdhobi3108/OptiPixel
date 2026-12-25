
const mongoose = require("mongoose");

// ---------------------------------------------
// STORAGE PLAN LIMITS
// ---------------------------------------------

const STORAGE_LIMITS = {
  free: 500 * 1024 * 1024,
  pro: 5 * 1024 * 1024 * 1024,
  business: 20 * 1024 * 1024 * 1024,
};

const PLAN_ENUM = ["free", "pro", "business"];
const BILLING_INTERVAL_ENUM = ["monthly", "yearly"];

// ---------------------------------------------
// USER SCHEMA
// ---------------------------------------------

const UserSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      default: undefined,
      required: function () {
        return this.authProvider === "local";
      },
      minlength: 8,
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },

    verified: {
      type: Boolean,
      default: false,
    },

    img_count: {
      type: Number,
      default: 0,
      min: 0,
    },

    recent: {
      type: Array,
      default: [],
    },

    // ---------------------------------------------
    // WORKSPACE UNLOCK SESSION VERSION
    //
    // Incremented during logout to invalidate every
    // previously issued workspace unlock token.
    // ---------------------------------------------

    workspaceUnlockVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    // ---------------------------------------------
    // CURRENT PLAN AND STORAGE
    // ---------------------------------------------

    plan: {
      type: String,
      enum: PLAN_ENUM,
      default: "free",
      index: true,
    },

    storageLimitBytes: {
      type: Number,
      default: STORAGE_LIMITS.free,
      min: 0,
    },

    storageUsedBytes: {
      type: Number,
      default: 0,
      min: 0,
    },

    storageUsageInitialized: {
      type: Boolean,
      default: false,
    },

    // ---------------------------------------------
    // SUBSCRIPTION
    // ---------------------------------------------

    subscription: {
      status: {
        type: String,
        enum: [
          "inactive",
          "active",
          "pending",
          "cancelled",
          "expired",
          "past_due",
          "halted",
        ],
        default: "inactive",
      },

      provider: {
        type: String,
        enum: ["razorpay", null],
        default: null,
      },

      billingInterval: {
        type: String,
        enum: [...BILLING_INTERVAL_ENUM, null],
        default: null,
      },

      razorpayPlanId: {
        type: String,
        default: null,
      },

      providerSubscriptionId: {
        type: String,
        default: null,
        index: true,
      },

      providerCustomerId: {
        type: String,
        default: null,
      },

      // ---------------------------------------------
      // BILLING PERIOD
      // ---------------------------------------------

      currentPeriodStart: {
        type: Date,
        default: null,
      },

      currentPeriodEnd: {
        type: Date,
        default: null,
      },

      // ---------------------------------------------
      // CANCELLATION SETTINGS
      // ---------------------------------------------

      cancelAtCycleEnd: {
        type: Boolean,
        default: false,
      },

      cancelAtPeriodEnd: {
        type: Boolean,
        default: false,
      },

      cancelRequestedAt: {
        type: Date,
        default: null,
      },

      // ---------------------------------------------
      // SCHEDULED PLAN SWITCH
      // ---------------------------------------------

      scheduledSwitch: {
        plan: {
          type: String,
          enum: [...PLAN_ENUM, null],
          default: null,
        },

        billingInterval: {
          type: String,
          enum: [...BILLING_INTERVAL_ENUM, null],
          default: null,
        },

        razorpayPlanId: {
          type: String,
          default: null,
        },

        requestedAt: {
          type: Date,
          default: null,
        },

        effectiveAt: {
          type: Date,
          default: null,
        },

        status: {
          type: String,
          enum: [
            "scheduled",
            "ready",
            "checkout_pending",
            null,
          ],
          default: null,
        },
      },

      // ---------------------------------------------
      // SUBSCRIPTION LIFECYCLE
      // ---------------------------------------------

      activatedAt: {
        type: Date,
        default: null,
      },

      endedAt: {
        type: Date,
        default: null,
      },

      // ---------------------------------------------
      // PENDING CHECKOUT
      // ---------------------------------------------

      pending: {
        plan: {
          type: String,
          enum: [...PLAN_ENUM, null],
          default: null,
        },

        billingInterval: {
          type: String,
          enum: [...BILLING_INTERVAL_ENUM, null],
          default: null,
        },

        razorpayPlanId: {
          type: String,
          default: null,
        },

        providerSubscriptionId: {
          type: String,
          default: null,
        },

        createdAt: {
          type: Date,
          default: null,
        },
      },

      // ---------------------------------------------
      // LAST PAYMENT INFORMATION
      // ---------------------------------------------

      lastPaymentId: {
        type: String,
        default: null,
      },

      lastPaymentStatus: {
        type: String,
        enum: [
          "created",
          "authorized",
          "captured",
          "failed",
          "refunded",
          null,
        ],
        default: null,
      },

      lastPaymentAmountPaise: {
        type: Number,
        default: null,
        min: 0,
      },

      lastPaymentCurrency: {
        type: String,
        default: "INR",
      },

      lastPaymentAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

// ---------------------------------------------
// MODEL EXPORT
// ---------------------------------------------

const User = mongoose.model("users", UserSchema);

User.STORAGE_LIMITS = STORAGE_LIMITS;

module.exports = User;
