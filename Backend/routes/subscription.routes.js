
const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { StatusCodes } = require("http-status-codes");

const User = require("../schemas/userSchema");
const authenticateToken = require("../middleware/authenticateToken");

const router = express.Router();

// --------------------------------------------------
// STORAGE LIMITS
// --------------------------------------------------

const STORAGE_LIMITS = {
  free: 500 * 1024 * 1024,
  pro: 5 * 1024 * 1024 * 1024,
  business: 20 * 1024 * 1024 * 1024,
};

const TERMINAL_STATUSES = [
  "cancelled",
  "completed",
  "expired",
];

const PENDING_STATUSES = [
  "created",
  "authenticated",
  "pending",
];

// --------------------------------------------------
// SERVER-SIDE PLAN CATALOG
// --------------------------------------------------

const PLAN_CATALOG = {
  pro: {
    name: "Pro",
    storageLimitBytes: STORAGE_LIMITS.pro,

    monthly: {
      amount: 19900,
      currency: "INR",
      interval: "monthly",
      razorpayPlanId: process.env.RAZORPAY_PRO_MONTHLY_PLAN_ID,
    },

    yearly: {
      amount: 199000,
      currency: "INR",
      interval: "yearly",
      razorpayPlanId: process.env.RAZORPAY_PRO_YEARLY_PLAN_ID,
    },
  },

  business: {
    name: "Business",
    storageLimitBytes: STORAGE_LIMITS.business,

    monthly: {
      amount: 49900,
      currency: "INR",
      interval: "monthly",
      razorpayPlanId: process.env.RAZORPAY_BUSINESS_MONTHLY_PLAN_ID,
    },

    yearly: {
      amount: 499000,
      currency: "INR",
      interval: "yearly",
      razorpayPlanId: process.env.RAZORPAY_BUSINESS_YEARLY_PLAN_ID,
    },
  },
};

// --------------------------------------------------
// RAZORPAY CLIENT
// --------------------------------------------------

const razorpay =
  process.env.RAZORPAY_KEY_ID &&
  process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

const requireRazorpay = (res) => {
  if (!razorpay) {
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Razorpay credentials are not configured.",
    });

    return false;
  }

  return true;
};

// --------------------------------------------------
// GENERAL HELPERS
// --------------------------------------------------

const getUserId = (req) =>
  req.user?.id ||
  req.user?._id ||
  req.auth?.userId ||
  null;

const getApiError = (error) =>
  error?.error?.description ||
  error?.description ||
  error?.message ||
  "An unexpected subscription error occurred.";

const getPlanDetails = (plan, billingInterval) => {
  const selectedPlan = PLAN_CATALOG[plan];

  if (!selectedPlan) return null;

  if (!["monthly", "yearly"].includes(billingInterval)) {
    return null;
  }

  const billing = selectedPlan[billingInterval];

  if (
    !billing ||
    typeof billing.razorpayPlanId !== "string" ||
    !billing.razorpayPlanId.trim() ||
    billing.razorpayPlanId.startsWith("plan_xxxx")
  ) {
    return null;
  }

  return {
    plan,
    planName: selectedPlan.name,
    storageLimitBytes: selectedPlan.storageLimitBytes,
    ...billing,
  };
};

const getSubscriptionPeriod = (subscription) => ({
  currentPeriodStart: subscription.current_start
    ? new Date(subscription.current_start * 1000)
    : null,

  currentPeriodEnd: subscription.current_end
    ? new Date(subscription.current_end * 1000)
    : null,
});

const clearPendingSubscription = (user) => {
  user.subscription.pending = {
    plan: null,
    billingInterval: null,
    razorpayPlanId: null,
    providerSubscriptionId: null,
    createdAt: null,
  };

  if (user.subscription.status === "pending") {
    user.subscription.status = "inactive";
  }
};

const clearScheduledSwitch = (user) => {
  user.subscription.scheduledSwitch = {
    plan: null,
    billingInterval: null,
    razorpayPlanId: null,
    requestedAt: null,
    effectiveAt: null,
    status: null,
  };
};

// --------------------------------------------------
// SIGNATURE VERIFICATION
//
// Subscription signature:
// payment_id|subscription_id
// --------------------------------------------------

const verifyCheckoutSignature = (
  paymentId,
  subscriptionId,
  receivedSignature
) => {
  if (
    !process.env.RAZORPAY_KEY_SECRET ||
    typeof paymentId !== "string" ||
    typeof subscriptionId !== "string" ||
    typeof receivedSignature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(receivedSignature)
  ) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${paymentId}|${subscriptionId}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  const receivedBuffer = Buffer.from(receivedSignature, "hex");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
};

// --------------------------------------------------
// FINALIZE OLD SUBSCRIPTION
//
// Called only after Razorpay confirms a terminal status.
// The previous paid plan is then changed to Free.
// --------------------------------------------------

const finalizeEndedSubscription = async (
  user,
  razorpaySubscription
) => {
  const status = String(
    razorpaySubscription?.status || ""
  ).toLowerCase();

  if (!TERMINAL_STATUSES.includes(status)) {
    return false;
  }

  const period = getSubscriptionPeriod(razorpaySubscription);

  user.plan = "free";
  user.storageLimitBytes = STORAGE_LIMITS.free;

  user.subscription.status =
    status === "completed" ? "expired" : "cancelled";

  user.subscription.endedAt = new Date();

  user.subscription.cancelAtCycleEnd = false;
  user.subscription.cancelAtPeriodEnd = false;
  user.subscription.cancelRequestedAt = null;

  if (period.currentPeriodEnd) {
    user.subscription.currentPeriodEnd =
      period.currentPeriodEnd;
  }

  const scheduled = user.subscription.scheduledSwitch;

  if (
    scheduled?.plan &&
    scheduled?.billingInterval &&
    scheduled?.razorpayPlanId
  ) {
    scheduled.status = "ready";
  }

  await user.save();

  return true;
};

// --------------------------------------------------
// RECONCILE SCHEDULED CANCELLATION
//
// /me and /create call this before reporting or
// permitting a replacement checkout.
// --------------------------------------------------

const reconcileScheduledSwitch = async (user) => {
  const subscription = user.subscription;

  if (
    !subscription?.providerSubscriptionId ||
    !subscription?.cancelAtPeriodEnd
  ) {
    return {
      changed: false,
      ready: subscription?.scheduledSwitch?.status === "ready",
    };
  }

  const scheduled = subscription.scheduledSwitch;

  if (
    scheduled?.status === "ready" ||
    subscription.status !== "active"
  ) {
    return {
      changed: false,
      ready: scheduled?.status === "ready",
    };
  }

  const oldSubscription = await razorpay.subscriptions.fetch(
    subscription.providerSubscriptionId
  );

  const oldStatus = String(
    oldSubscription.status || ""
  ).toLowerCase();

  if (TERMINAL_STATUSES.includes(oldStatus)) {
    await finalizeEndedSubscription(user, oldSubscription);

    return {
      changed: true,
      ready: Boolean(user.subscription.scheduledSwitch?.plan),
      razorpayStatus: oldStatus,
    };
  }

  return {
    changed: false,
    ready: false,
    razorpayStatus: oldStatus,
  };
};

// --------------------------------------------------
// ACTIVATE NEW SUBSCRIPTION
// --------------------------------------------------

const activateSubscription = async (
  user,
  razorpaySubscription,
  pending
) => {
  const planDetails = getPlanDetails(
    pending.plan,
    pending.billingInterval
  );

  if (!planDetails) {
    throw new Error("Subscription plan configuration is invalid.");
  }

  if (
    razorpaySubscription.id !== pending.providerSubscriptionId
  ) {
    throw new Error("Razorpay subscription ID does not match.");
  }

  if (
    razorpaySubscription.plan_id !== planDetails.razorpayPlanId ||
    razorpaySubscription.plan_id !== pending.razorpayPlanId
  ) {
    throw new Error("Razorpay plan does not match the selected plan.");
  }

  if (razorpaySubscription.status !== "active") {
    throw new Error("Razorpay subscription is not active.");
  }

  const period = getSubscriptionPeriod(razorpaySubscription);

  user.plan = pending.plan;
  user.storageLimitBytes = planDetails.storageLimitBytes;

  user.subscription.status = "active";
  user.subscription.provider = "razorpay";

  user.subscription.billingInterval =
    pending.billingInterval;

  user.subscription.razorpayPlanId =
    planDetails.razorpayPlanId;

  user.subscription.providerSubscriptionId =
    razorpaySubscription.id;

  user.subscription.providerCustomerId =
    razorpaySubscription.customer_id || null;

  user.subscription.currentPeriodStart =
    period.currentPeriodStart;

  user.subscription.currentPeriodEnd =
    period.currentPeriodEnd;

  user.subscription.activatedAt = new Date();
  user.subscription.endedAt = null;

  user.subscription.cancelAtCycleEnd = false;
  user.subscription.cancelAtPeriodEnd = false;
  user.subscription.cancelRequestedAt = null;

  clearPendingSubscription(user);
  clearScheduledSwitch(user);

  await user.save();
};

// --------------------------------------------------
// GET AVAILABLE PLANS
// GET /subscriptions/plans
// --------------------------------------------------

router.get("/plans", authenticateToken, (req, res) => {
  return res.status(StatusCodes.OK).json({
    success: true,

    plans: {
      free: {
        name: "Free",
        storageLimitBytes: STORAGE_LIMITS.free,
        price: 0,
      },

      pro: {
        name: "Pro",
        storageLimitBytes: STORAGE_LIMITS.pro,
        monthlyPrice: 199,
        yearlyPrice: 1990,
      },

      business: {
        name: "Business",
        storageLimitBytes: STORAGE_LIMITS.business,
        monthlyPrice: 499,
        yearlyPrice: 4990,
      },
    },
  });
});

// --------------------------------------------------
// GET CURRENT SUBSCRIPTION
// GET /subscriptions/me
// --------------------------------------------------

router.get("/me", authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId).select(
      "plan storageLimitBytes storageUsedBytes subscription"
    );

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    if (
      user.subscription?.cancelAtPeriodEnd &&
      user.subscription?.providerSubscriptionId &&
      requireRazorpayForReconciliation()
    ) {
      try {
        await reconcileScheduledSwitch(user);
      } catch (reconcileError) {
        console.error(
          "Subscription reconciliation failed:",
          getApiError(reconcileError)
        );
      }
    }

    return res.status(StatusCodes.OK).json({
      success: true,

      subscription: user.subscription,
      plan: user.plan,

      storageLimitBytes: user.storageLimitBytes,
      storageUsedBytes: user.storageUsedBytes,

      remainingStorageBytes: Math.max(
        0,
        user.storageLimitBytes - user.storageUsedBytes
      ),
    });
  } catch (error) {
    console.error("Get subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Unable to fetch subscription details.",
    });
  }
});

// --------------------------------------------------
// HELPER: RAZORPAY CONFIGURED
// --------------------------------------------------

const requireRazorpayForReconciliation = () => Boolean(razorpay);

// --------------------------------------------------
// SYNC EXISTING RAZORPAY SUBSCRIPTION
// POST /subscriptions/sync
// --------------------------------------------------

router.post("/sync", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const userId = getUserId(req);

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    // An active subscription scheduled for cancellation
    // must remain active until Razorpay ends it.
    if (
      user.subscription?.status === "active" &&
      user.subscription?.cancelAtPeriodEnd
    ) {
      const reconciliation = await reconcileScheduledSwitch(user);

      return res.status(StatusCodes.OK).json({
        success: true,
        message: reconciliation.ready
          ? "The previous subscription has ended. Your replacement plan is ready."
          : "Your current subscription remains active until its scheduled end date.",
        plan: user.plan,
        subscriptionStatus: user.subscription.status,
        scheduledSwitch: user.subscription.scheduledSwitch,
      });
    }

    if (user.subscription?.status === "active") {
      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Subscription is already active.",
        plan: user.plan,
        subscriptionStatus: user.subscription.status,
        storageLimitBytes: user.storageLimitBytes,
      });
    }

    const pending = user.subscription?.pending;

    if (
      !pending?.providerSubscriptionId ||
      !pending?.plan ||
      !pending?.billingInterval ||
      !pending?.razorpayPlanId
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "No valid pending subscription was found.",
      });
    }

    const planDetails = getPlanDetails(
      pending.plan,
      pending.billingInterval
    );

    if (
      !planDetails ||
      pending.razorpayPlanId !== planDetails.razorpayPlanId
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Pending subscription configuration is invalid.",
      });
    }

    const razorpaySubscription =
      await razorpay.subscriptions.fetch(
        pending.providerSubscriptionId
      );

    if (
      razorpaySubscription.id !== pending.providerSubscriptionId ||
      razorpaySubscription.plan_id !== pending.razorpayPlanId
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Razorpay subscription verification failed.",
      });
    }

    if (razorpaySubscription.status !== "active") {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "Razorpay subscription is not active yet. No plan changes were made.",
        subscriptionStatus: razorpaySubscription.status,
      });
    }

    await activateSubscription(
      user,
      razorpaySubscription,
      pending
    );

    return res.status(StatusCodes.OK).json({
      success: true,
      message: "Subscription synchronized successfully.",
      plan: user.plan,
      subscriptionStatus: user.subscription.status,
      storageLimitBytes: user.storageLimitBytes,
    });
  } catch (error) {
    console.error("Subscription sync error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: getApiError(error),
    });
  }
});

// --------------------------------------------------
// SCHEDULE PLAN SWITCH
// POST /subscriptions/switch
//
// Body:
// {
//   "plan": "business",
//   "billingInterval": "yearly"
// }
//
// This does not create a new subscription.
// It schedules the existing subscription to end
// at the current billing cycle boundary.
// --------------------------------------------------

router.post("/switch", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const { plan, billingInterval } = req.body;

    const targetPlan = getPlanDetails(plan, billingInterval);

    if (!targetPlan) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Invalid target plan or billing interval.",
      });
    }

    const userId = getUserId(req);

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    const subscription = user.subscription;

    if (
      subscription?.pending?.providerSubscriptionId
    ) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "A subscription checkout is already pending. Resolve that checkout before scheduling a plan switch.",
      });
    }

    if (
      subscription?.status !== "active" ||
      !subscription?.providerSubscriptionId
    ) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "An active paid subscription is required to schedule a plan switch.",
      });
    }

    const samePlan =
      user.plan === plan &&
      subscription.billingInterval === billingInterval;

    if (samePlan) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "You are already subscribed to this plan and billing interval.",
      });
    }

    // Fetch the real Razorpay subscription before scheduling.
    const oldSubscription = await razorpay.subscriptions.fetch(
      subscription.providerSubscriptionId
    );

    if (oldSubscription.status !== "active") {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          `Your Razorpay subscription is currently ${oldSubscription.status}. Refresh your subscription status before switching.`,
        subscriptionStatus: oldSubscription.status,
      });
    }

    const period = getSubscriptionPeriod(oldSubscription);

    const effectiveAt =
      period.currentPeriodEnd ||
      subscription.currentPeriodEnd;

    if (!effectiveAt || Number.isNaN(new Date(effectiveAt).getTime())) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "Razorpay has not provided a valid billing period end date. Please contact support before scheduling a switch.",
      });
    }

    // If cancellation is already scheduled, do not send
    // another cancellation request. Update only the target.
    if (
      !subscription.cancelAtPeriodEnd &&
      !subscription.cancelAtCycleEnd
    ) {
      await razorpay.subscriptions.cancel(
        subscription.providerSubscriptionId,
        true
      );
    }

    subscription.cancelAtCycleEnd = true;
    subscription.cancelAtPeriodEnd = true;
    subscription.cancelRequestedAt =
      subscription.cancelRequestedAt || new Date();

    subscription.currentPeriodEnd = new Date(effectiveAt);

    subscription.scheduledSwitch = {
      plan,
      billingInterval,
      razorpayPlanId: targetPlan.razorpayPlanId,
      requestedAt: new Date(),
      effectiveAt: new Date(effectiveAt),
      status: "scheduled",
    };

    await user.save();

    return res.status(StatusCodes.OK).json({
      success: true,
      message:
        `Your ${targetPlan.planName} ${billingInterval} switch has been scheduled. Your current plan remains active until ${new Date(effectiveAt).toLocaleDateString("en-IN")}.`,
      scheduledSwitch: subscription.scheduledSwitch,
      currentPlan: user.plan,
      currentBillingInterval: subscription.billingInterval,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: true,
    });
  } catch (error) {
    console.error("Schedule plan switch error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: getApiError(error),
    });
  }
});

// --------------------------------------------------
// CREATE OR REUSE SUBSCRIPTION
// POST /subscriptions/create
// --------------------------------------------------

router.post("/create", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const { plan, billingInterval } = req.body;

    const planDetails = getPlanDetails(plan, billingInterval);

    if (!planDetails) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message:
          "Invalid plan, billing interval, or missing Razorpay plan ID.",
      });
    }

    const userId = getUserId(req);

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    // ----------------------------------------------
    // RECONCILE THE OLD SUBSCRIPTION
    // ----------------------------------------------

    if (
      user.subscription?.cancelAtPeriodEnd &&
      user.subscription?.providerSubscriptionId
    ) {
      await reconcileScheduledSwitch(user);
    }

    const scheduled = user.subscription?.scheduledSwitch;

    // ----------------------------------------------
    // ACTIVE SUBSCRIPTION
    // ----------------------------------------------

    if (user.subscription?.status === "active") {
      if (!user.subscription?.cancelAtPeriodEnd) {
        return res.status(StatusCodes.CONFLICT).json({
          success: false,
          message:
            "You already have an active subscription. Schedule a plan switch before starting another checkout.",
        });
      }

      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "Your current subscription is still active. The replacement checkout will become available after Razorpay confirms the current subscription has ended.",
        switchScheduled: Boolean(scheduled?.plan),
        effectiveAt: scheduled?.effectiveAt || user.subscription.currentPeriodEnd,
      });
    }

    // ----------------------------------------------
    // REQUIRE THE SCHEDULED TARGET
    // ----------------------------------------------

    if (scheduled?.plan) {
      if (
        scheduled.plan !== plan ||
        scheduled.billingInterval !== billingInterval ||
        scheduled.razorpayPlanId !== planDetails.razorpayPlanId
      ) {
        return res.status(StatusCodes.CONFLICT).json({
          success: false,
          message:
            "Your scheduled switch is for a different plan or billing interval. Continue with the scheduled selection first.",
          scheduledSwitch: scheduled,
        });
      }

      if (scheduled.status !== "ready" &&
          scheduled.status !== "checkout_pending") {
        return res.status(StatusCodes.CONFLICT).json({
          success: false,
          message:
            "Your previous subscription has not yet been confirmed as ended by Razorpay.",
          scheduledSwitch: scheduled,
          effectiveAt: scheduled.effectiveAt,
        });
      }
    } else if (
      user.subscription?.providerSubscriptionId &&
      !TERMINAL_STATUSES.includes(user.subscription?.status)
    ) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "Your previous subscription must be resolved before creating another subscription.",
      });
    }

    // ----------------------------------------------
    // CHECK EXISTING PENDING CHECKOUT
    // ----------------------------------------------

    const pending = user.subscription?.pending;
    const existingSubscriptionId =
      pending?.providerSubscriptionId;

    if (existingSubscriptionId) {
      let existing;

      try {
        existing = await razorpay.subscriptions.fetch(
          existingSubscriptionId
        );
      } catch (fetchError) {
        return res.status(StatusCodes.SERVICE_UNAVAILABLE).json({
          success: false,
          message:
            "We could not verify your existing subscription with Razorpay. Your existing checkout has been preserved.",
          subscriptionId: existingSubscriptionId,
        });
      }

      if (existing.status === "active") {
        return res.status(StatusCodes.CONFLICT).json({
          success: false,
          message:
            "Your existing Razorpay subscription is already active. Synchronize it before creating another subscription.",
          subscriptionId: existing.id,
          subscriptionStatus: existing.status,
          syncRequired: true,
        });
      }

      if (PENDING_STATUSES.includes(existing.status)) {
        const samePlan =
          pending.plan === plan &&
          pending.billingInterval === billingInterval &&
          pending.razorpayPlanId === planDetails.razorpayPlanId;

        if (!samePlan) {
          return res.status(StatusCodes.CONFLICT).json({
            success: false,
            message:
              "You already have a pending checkout for another plan or billing interval.",
            existingPlan: pending.plan,
            existingBillingInterval: pending.billingInterval,
            subscriptionId: existing.id,
          });
        }

        return res.status(StatusCodes.OK).json({
          success: true,
          message: "Existing subscription is ready for checkout.",
          keyId: process.env.RAZORPAY_KEY_ID,
          subscriptionId: existing.id,
          plan: pending.plan,
          billingInterval: pending.billingInterval,
          amount: planDetails.amount,
          currency: planDetails.currency,
          status: existing.status,
          reused: true,
        });
      }

      if (existing.status === "halted") {
        return res.status(StatusCodes.CONFLICT).json({
          success: false,
          message:
            "Your existing subscription is halted by Razorpay. Resolve its payment issue before creating another subscription.",
          subscriptionId: existing.id,
          subscriptionStatus: existing.status,
        });
      }

      if (!TERMINAL_STATUSES.includes(existing.status)) {
        return res.status(StatusCodes.CONFLICT).json({
          success: false,
          message:
            "Your existing checkout has an unexpected status. Please contact support before creating another subscription.",
          subscriptionId: existing.id,
          subscriptionStatus: existing.status,
        });
      }

      clearPendingSubscription(user);
    }

    // ----------------------------------------------
    // CREATE NEW RAZORPAY SUBSCRIPTION
    // ----------------------------------------------

    const totalCount =
      billingInterval === "monthly" ? 1200 : 100;

    const created = await razorpay.subscriptions.create({
      plan_id: planDetails.razorpayPlanId,
      total_count: totalCount,
      quantity: 1,
      customer_notify: true,

      notes: {
        userId: String(user._id),
        plan,
        billingInterval,
        app: "OptiPixel",
        environment: "test",
      },
    });

    user.subscription.status = "pending";

    user.subscription.pending = {
      plan,
      billingInterval,
      razorpayPlanId: planDetails.razorpayPlanId,
      providerSubscriptionId: created.id,
      createdAt: new Date(),
    };

    if (scheduled?.plan) {
      scheduled.status = "checkout_pending";
    }

    await user.save();

    return res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Subscription created. Complete checkout to continue.",
      keyId: process.env.RAZORPAY_KEY_ID,
      subscriptionId: created.id,
      plan,
      billingInterval,
      amount: planDetails.amount,
      currency: planDetails.currency,
      status: created.status,
      reused: false,
    });
  } catch (error) {
    console.error("Create subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: getApiError(error),
    });
  }
});

// --------------------------------------------------
// VERIFY CHECKOUT
// POST /subscriptions/verify
// --------------------------------------------------

router.post("/verify", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const {
      razorpay_payment_id: paymentId,
      razorpay_subscription_id: subscriptionId,
      razorpay_signature: signature,
    } = req.body;

    if (!paymentId || !subscriptionId || !signature) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Missing Razorpay checkout verification details.",
      });
    }

    const userId = getUserId(req);

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    const pending = user.subscription?.pending;

    if (
      !pending?.providerSubscriptionId ||
      pending.providerSubscriptionId !== subscriptionId
    ) {
      return res.status(StatusCodes.FORBIDDEN).json({
        success: false,
        message: "Subscription does not belong to this account.",
      });
    }

    const signatureIsValid = verifyCheckoutSignature(
      paymentId,
      subscriptionId,
      signature
    );

    if (!signatureIsValid) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message:
          "Razorpay payment signature verification failed. Check that checkout and backend use the same API key pair and environment.",
      });
    }

    const razorpaySubscription =
      await razorpay.subscriptions.fetch(subscriptionId);

    if (
      razorpaySubscription.plan_id !== pending.razorpayPlanId
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Subscription plan verification failed.",
      });
    }

    user.subscription.lastPaymentId = paymentId;
    user.subscription.lastPaymentStatus = "authorized";
    user.subscription.lastPaymentAt = new Date();

    if (razorpaySubscription.status === "active") {
      await activateSubscription(
        user,
        razorpaySubscription,
        pending
      );

      return res.status(StatusCodes.OK).json({
        success: true,
        message: "Subscription activated successfully.",
        plan: user.plan,
        storageLimitBytes: user.storageLimitBytes,
        subscriptionStatus: "active",
      });
    }

    user.subscription.status = "pending";

    await user.save();

    return res.status(StatusCodes.ACCEPTED).json({
      success: true,
      message:
        "Checkout verified. Waiting for Razorpay to confirm subscription activation.",
      subscriptionStatus: razorpaySubscription.status,
    });
  } catch (error) {
    console.error("Verify subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: getApiError(error),
    });
  }
});

// --------------------------------------------------
// CANCEL SUBSCRIPTION WITHOUT A REPLACEMENT
// POST /subscriptions/cancel
// --------------------------------------------------

router.post("/cancel", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const userId = getUserId(req);

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    const subscription = user.subscription;

    if (
      !subscription?.providerSubscriptionId ||
      subscription.status !== "active"
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "No active subscription is available to cancel.",
      });
    }

    if (subscription.cancelAtPeriodEnd) {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message: "Cancellation is already scheduled.",
      });
    }

    const result = await razorpay.subscriptions.cancel(
      subscription.providerSubscriptionId,
      true
    );

    subscription.cancelAtCycleEnd = true;
    subscription.cancelAtPeriodEnd = true;
    subscription.cancelRequestedAt = new Date();

    // A normal cancellation must not leave a stale switch intent.
    clearScheduledSwitch(user);

    await user.save();

    return res.status(StatusCodes.OK).json({
      success: true,
      message:
        "Cancellation has been scheduled for the end of your current billing period.",
      subscriptionStatus: result.status,
      cancelAtCycleEnd: true,
      currentPeriodEnd: subscription.currentPeriodEnd,
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: getApiError(error),
    });
  }
});

module.exports = router;
