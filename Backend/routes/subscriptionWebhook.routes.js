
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

// --------------------------------------------------
// SERVER-SIDE PLAN CATALOG
// Never accept prices or Razorpay plan IDs from clients.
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
      message: "Razorpay test credentials are not configured.",
    });

    return false;
  }

  return true;
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const getUserId = (req) => req.user?.id || req.user?._id;

const getPlanDetails = (plan, billingInterval) => {
  const selectedPlan = PLAN_CATALOG[plan];

  if (!selectedPlan) return null;

  if (!["monthly", "yearly"].includes(billingInterval)) {
    return null;
  }

  const billing = selectedPlan[billingInterval];

  if (
    !billing ||
    !billing.razorpayPlanId ||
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

const verifyCheckoutSignature = (
  paymentId,
  subscriptionId,
  receivedSignature
) => {
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${paymentId}|${subscriptionId}`)
    .digest("hex");

  if (
    typeof receivedSignature !== "string" ||
    receivedSignature.length !== expectedSignature.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature, "hex"),
    Buffer.from(receivedSignature, "hex")
  );
};

// Only grant paid access when Razorpay confirms an active subscription.
const activateSubscription = async (user, razorpaySubscription, pending) => {
  const planDetails = getPlanDetails(
    pending.plan,
    pending.billingInterval
  );

  if (!planDetails) {
    throw new Error("The subscription plan configuration is invalid.");
  }

  if (
    razorpaySubscription.plan_id !== planDetails.razorpayPlanId
  ) {
    throw new Error("Razorpay plan does not match the selected plan.");
  }

  const period = getSubscriptionPeriod(razorpaySubscription);

  user.plan = pending.plan;
  user.storageLimitBytes = planDetails.storageLimitBytes;

  user.subscription.status = "active";
  user.subscription.provider = "razorpay";
  user.subscription.billingInterval = pending.billingInterval;
  user.subscription.razorpayPlanId = planDetails.razorpayPlanId;
  user.subscription.providerSubscriptionId = razorpaySubscription.id;
  user.subscription.providerCustomerId =
    razorpaySubscription.customer_id || null;

  user.subscription.currentPeriodStart = period.currentPeriodStart;
  user.subscription.currentPeriodEnd = period.currentPeriodEnd;

  user.subscription.activatedAt =
    user.subscription.activatedAt || new Date();

  user.subscription.cancelAtCycleEnd = false;
  user.subscription.cancelAtPeriodEnd = false;

  user.subscription.pending = {
    plan: null,
    billingInterval: null,
    razorpayPlanId: null,
    providerSubscriptionId: null,
    createdAt: null,
  };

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
    const user = await User.findById(getUserId(req)).select(
      "plan storageLimitBytes storageUsedBytes subscription"
    );

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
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
    console.error("Get subscription error:", error.message);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Unable to fetch subscription details.",
    });
  }
});

// --------------------------------------------------
// CREATE SUBSCRIPTION
// POST /subscriptions/create
// Body: { plan: "pro", billingInterval: "monthly" }
// --------------------------------------------------

router.post("/create", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const { plan, billingInterval } = req.body;

    const planDetails = getPlanDetails(plan, billingInterval);

    if (!planDetails) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Invalid plan, billing interval, or missing Razorpay plan ID.",
      });
    }

    const user = await User.findById(getUserId(req));

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.subscription?.status === "active") {
      return res.status(StatusCodes.CONFLICT).json({
        success: false,
        message:
          "You already have an active subscription. Cancel or manage your current subscription first.",
      });
    }

    // Reuse an existing unfinished subscription instead of creating duplicates.
    const existingSubscriptionId =
      user.subscription?.pending?.providerSubscriptionId;

    if (existingSubscriptionId) {
      try {
        const existing = await razorpay.subscriptions.fetch(
          existingSubscriptionId
        );

        if (
          ["created", "authenticated", "pending"].includes(
            existing.status
          )
        ) {
          return res.status(StatusCodes.OK).json({
            success: true,
            message: "An existing subscription is awaiting checkout.",
            keyId: process.env.RAZORPAY_KEY_ID,
            subscriptionId: existing.id,
            plan: user.subscription.pending.plan,
            billingInterval:
              user.subscription.pending.billingInterval,
          });
        }
      } catch (fetchError) {
        console.error(
          "Existing subscription lookup:",
          fetchError.message
        );
      }

      user.subscription.pending = {
        plan: null,
        billingInterval: null,
        razorpayPlanId: null,
        providerSubscriptionId: null,
        createdAt: null,
      };
    }

    // Razorpay supports a maximum subscription duration of 100 years.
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
        environment: "local-test",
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
    });
  } catch (error) {
    console.error("Create subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message:
        error.error?.description ||
        error.message ||
        "Unable to create subscription.",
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

    const user = await User.findById(getUserId(req));

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    const pending = user.subscription?.pending;

    // Do not trust a subscription ID supplied by the browser.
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
        message: "Razorpay payment signature verification failed.",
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

    // Checkout verification alone does not grant paid storage.
    user.subscription.status = "pending";
    await user.save();

    return res.status(StatusCodes.ACCEPTED).json({
      success: true,
      message:
        "Checkout verified. Waiting for Razorpay subscription activation confirmation.",
      subscriptionStatus: razorpaySubscription.status,
    });
  } catch (error) {
    console.error("Verify subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message:
        error.error?.description ||
        error.message ||
        "Unable to verify subscription.",
    });
  }
});

// --------------------------------------------------
// CANCEL SUBSCRIPTION
// POST /subscriptions/cancel
// --------------------------------------------------

router.post("/cancel", authenticateToken, async (req, res) => {
  try {
    if (!requireRazorpay(res)) return;

    const user = await User.findById(getUserId(req));

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "User not found.",
      });
    }

    const subscriptionId =
      user.subscription?.providerSubscriptionId;

    if (
      !subscriptionId ||
      user.subscription?.status !== "active"
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "No active subscription is available to cancel.",
      });
    }

    const result = await razorpay.subscriptions.cancel(
      subscriptionId,
      true
    );

    user.subscription.cancelAtCycleEnd = true;
    user.subscription.cancelAtPeriodEnd = true;
    user.subscription.cancelRequestedAt = new Date();

    await user.save();

    return res.status(StatusCodes.OK).json({
      success: true,
      message: "Subscription cancellation requested.",
      subscriptionStatus: result.status,
      cancelAtCycleEnd: true,
      currentPeriodEnd:
        user.subscription.currentPeriodEnd,
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message:
        error.error?.description ||
        error.message ||
        "Unable to cancel subscription.",
    });
  }
});

module.exports = router;
