
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import "./Dashboard.css";

import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AddIcon from "@mui/icons-material/Add";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import CollectionsOutlinedIcon from "@mui/icons-material/CollectionsOutlined";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import CreditCardOutlinedIcon from "@mui/icons-material/CreditCardOutlined";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import CloseIcon from "@mui/icons-material/Close";

// --------------------------------------------------
// API CONFIGURATION
// --------------------------------------------------

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const RAZORPAY_SCRIPT_URL =
  "https://checkout.razorpay.com/v1/checkout.js";

const PLAN_LIMITS = {
  free: 500 * 1024 * 1024,
  pro: 5 * 1024 * 1024 * 1024,
  business: 20 * 1024 * 1024 * 1024,
};

const PLAN_DETAILS = [
  {
    id: "free",
    name: "Free",
    capacity: "500 MB",
    description: "A place to begin creating.",
    features: [
      "500 MB cloud storage",
      "Image uploads",
      "Personal workspaces",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    capacity: "5 GB",
    description: "More room for growing collections.",
    features: [
      "5 GB cloud storage",
      "Everything in Free",
      "More room for your projects",
    ],
  },
  {
    id: "business",
    name: "Business",
    capacity: "20 GB",
    description: "Built for larger creative libraries.",
    features: [
      "20 GB cloud storage",
      "Everything in Pro",
      "Expanded storage capacity",
    ],
  },
];

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const getImageName = (image) => {
  if (typeof image === "string") return image;

  if (image && typeof image === "object") {
    return image.filename || image.name || image.imageName || "";
  }

  return "";
};

const formatDate = (dateValue) => {
  if (!dateValue) return "Recently uploaded";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Recently uploaded";
  }

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatBytes = (bytes) => {
  const value = Number(bytes);

  if (!Number.isFinite(value) || value <= 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];

  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );

  const formatted = value / Math.pow(1024, index);

  return `${formatted.toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
};

const formatPrice = (price) => {
  const value = Number(price);

  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "Free";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
};

const formatPeriodEnd = (dateValue) => {
  if (!dateValue) return "";

  const normalizedValue =
    typeof dateValue === "number" && dateValue < 100000000000
      ? dateValue * 1000
      : dateValue;

  const date = new Date(normalizedValue);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

const getStorageInfo = (data = {}) => {
  const storage = data.storage || data.storageDetails || {};

  const rawPlan = String(
    storage.plan || data.plan || "free"
  ).toLowerCase();

  const plan = PLAN_LIMITS[rawPlan] ? rawPlan : "free";

  const limitBytes = Number(
    storage.limitBytes ??
      storage.storageLimitBytes ??
      data.storageLimitBytes ??
      PLAN_LIMITS[plan]
  );

  const usedBytes = Number(
    storage.usedBytes ??
      storage.storageUsedBytes ??
      data.storageUsedBytes ??
      0
  );

  const safeLimit =
    Number.isFinite(limitBytes) && limitBytes > 0
      ? limitBytes
      : PLAN_LIMITS[plan];

  const safeUsed =
    Number.isFinite(usedBytes) && usedBytes > 0
      ? usedBytes
      : 0;

  const remainingValue = Number(
    storage.remainingBytes ??
      storage.remainingStorageBytes ??
      data.remainingBytes ??
      data.remainingStorageBytes ??
      safeLimit - safeUsed
  );

  const remainingBytes = Number.isFinite(remainingValue)
    ? Math.max(0, Math.min(safeLimit, remainingValue))
    : Math.max(0, safeLimit - safeUsed);

  const percentageValue = Number(
    storage.usagePercentage ??
      storage.usagePercent ??
      data.usagePercentage ??
      ((safeUsed / safeLimit) * 100)
  );

  const percentage = Number.isFinite(percentageValue)
    ? Math.min(100, Math.max(0, percentageValue))
    : 0;

  return {
    plan,
    planName:
      data.planName ||
      storage.planName ||
      plan.charAt(0).toUpperCase() + plan.slice(1),
    limitBytes: safeLimit,
    usedBytes: safeUsed,
    remainingBytes,
    percentage,
    initialized:
      storage.initialized ??
      storage.storageUsageInitialized ??
      data.storageUsageInitialized ??
      true,
  };
};

const getApiPayload = (response) => {
  return response?.data?.data || response?.data || {};
};

const getPlanName = (planId) => {
  return (
    PLAN_DETAILS.find((plan) => plan.id === planId)?.name ||
    String(planId || "").charAt(0).toUpperCase() +
      String(planId || "").slice(1)
  );
};

const getBillingIntervalName = (interval) => {
  return interval === "yearly" ? "Yearly" : "Monthly";
};

// --------------------------------------------------
// RAZORPAY SCRIPT LOADER
// --------------------------------------------------

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    let script = document.querySelector(
      `script[src="${RAZORPAY_SCRIPT_URL}"]`
    );

    if (script) {
      if (script.dataset.loaded === "true") {
        resolve(Boolean(window.Razorpay));
        return;
      }

      script.addEventListener(
        "load",
        () => {
          script.dataset.loaded = "true";
          resolve(Boolean(window.Razorpay));
        },
        { once: true }
      );

      script.addEventListener(
        "error",
        () => resolve(false),
        { once: true }
      );

      return;
    }

    script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;

    script.onload = () => {
      script.dataset.loaded = "true";
      resolve(Boolean(window.Razorpay));
    };

    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
};

// --------------------------------------------------
// DASHBOARD COMPONENT
// --------------------------------------------------

const Dashboard = () => {
  const navigate = useNavigate();

  const verificationInProgress = useRef(false);
  const mountedRef = useRef(true);
  const pollingRef = useRef(false);
  const syncInProgressRef = useRef(false);
  const switchInProgressRef = useRef(false);

  const [dashboardData, setDashboardData] = useState({
    username: "",
    noOfWS: 0,
    noOfImg: 0,
  });

  const [storage, setStorage] = useState(null);
  const [recentImages, setRecentImages] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Subscription state
  const [availablePlans, setAvailablePlans] = useState(null);
  const [subscriptionInfo, setSubscriptionInfo] = useState(null);

  const [plansLoading, setPlansLoading] = useState(true);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);

  const [billingInterval, setBillingInterval] = useState("monthly");

  const [busyPlan, setBusyPlan] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [switchLoading, setSwitchLoading] = useState(false);

  const [subscriptionError, setSubscriptionError] = useState("");
  const [subscriptionMessage, setSubscriptionMessage] = useState("");

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // --------------------------------------------------
  // FETCH DASHBOARD DATA
  // --------------------------------------------------

  const fetchDashboardData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const response = await axios.get(
        `${API_URL}/pic/dashboard`,
        { withCredentials: true }
      );

      const data = response.data?.data || response.data || {};

      const images = Array.isArray(data.recent)
        ? data.recent
        : [];

      const dates = Array.isArray(data.uploadedAt)
        ? data.uploadedAt
        : [];

      if (!mountedRef.current) return;

      setDashboardData({
        username: data.username || "",
        noOfWS: Number(data.noOfWS) || 0,
        noOfImg: Number(data.noOfImg) || 0,
      });

      setStorage(getStorageInfo(data));

      setRecentImages(
        images
          .map((image, index) => ({
            name: getImageName(image),
            date:
              dates[index] ||
              image?.uploadedAt ||
              image?.createdAt ||
              null,
          }))
          .filter((image) => image.name)
      );
    } catch (err) {
      console.error("Dashboard data fetch failed:", err);

      if (mountedRef.current) {
        setError(
          err.response?.data?.message ||
            "We couldn't load your workspace. Please try again."
        );
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  // --------------------------------------------------
  // FETCH SUBSCRIPTION INFORMATION + AUTO SYNC
  // --------------------------------------------------

  const fetchSubscriptionInfo = useCallback(async () => {
    try {
      setSubscriptionLoading(true);
      setSubscriptionError("");

      let response = await axios.get(
        `${API_URL}/subscriptions/me`,
        { withCredentials: true }
      );

      if (!mountedRef.current) return null;

      let data = getApiPayload(response);

      const currentSubscription = data.subscription || {};

      const currentStatus = String(
        currentSubscription.status || ""
      ).toLowerCase();

      const pendingDetails =
        currentSubscription.pending || {};

      const existingSubscriptionId =
        pendingDetails.providerSubscriptionId || "";

      const shouldSynchronize =
        Boolean(existingSubscriptionId) &&
        currentStatus !== "active";

      if (shouldSynchronize && !syncInProgressRef.current) {
        syncInProgressRef.current = true;

        try {
          const syncResponse = await axios.post(
            `${API_URL}/subscriptions/sync`,
            {},
            { withCredentials: true }
          );

          const syncData = getApiPayload(syncResponse);

          if (!mountedRef.current) return null;

          if (syncData.success === true) {
            response = await axios.get(
              `${API_URL}/subscriptions/me`,
              { withCredentials: true }
            );

            data = getApiPayload(response);

            setSubscriptionMessage(
              syncData.message ||
                "Your existing subscription has been synchronized successfully."
            );

            setSubscriptionError("");

            await fetchDashboardData();
          }
        } catch (syncError) {
          if (syncError.response?.status !== 409) {
            console.error(
              "Existing subscription synchronization failed:",
              syncError
            );

            if (mountedRef.current) {
              setSubscriptionError(
                syncError.response?.data?.message ||
                  "Unable to synchronize your existing subscription. Please refresh and try again."
              );
            }
          }
        } finally {
          syncInProgressRef.current = false;
        }
      }

      if (!mountedRef.current) return null;

      setSubscriptionInfo(data);

      const pendingInterval = String(
        data.subscription?.pending?.billingInterval || ""
      ).toLowerCase();

      const scheduledInterval = String(
        data.subscription?.scheduledSwitch?.billingInterval || ""
      ).toLowerCase();

      if (["monthly", "yearly"].includes(pendingInterval)) {
        setBillingInterval(pendingInterval);
      } else if (
        ["monthly", "yearly"].includes(scheduledInterval)
      ) {
        setBillingInterval(scheduledInterval);
      } else {
        const activeInterval = String(
          data.subscription?.billingInterval || ""
        ).toLowerCase();

        if (["monthly", "yearly"].includes(activeInterval)) {
          setBillingInterval(activeInterval);
        }
      }

      return data;
    } catch (err) {
      console.error(
        "Subscription information fetch failed:",
        err
      );

      if (mountedRef.current) {
        setSubscriptionError(
          err.response?.data?.message ||
            "Unable to load your subscription information."
        );
      }

      return null;
    } finally {
      if (mountedRef.current) {
        setSubscriptionLoading(false);
      }
    }
  }, [fetchDashboardData]);

  // --------------------------------------------------
  // FETCH AVAILABLE PLANS
  // --------------------------------------------------

  const fetchPlans = useCallback(async () => {
    try {
      setPlansLoading(true);

      const response = await axios.get(
        `${API_URL}/subscriptions/plans`,
        { withCredentials: true }
      );

      if (!mountedRef.current) return;

      const data = getApiPayload(response);

      setAvailablePlans(data.plans || null);
    } catch (err) {
      console.error("Subscription plans fetch failed:", err);

      if (mountedRef.current) {
        setSubscriptionError(
          err.response?.data?.message ||
            "Unable to load subscription plans. Please refresh."
        );
      }
    } finally {
      if (mountedRef.current) {
        setPlansLoading(false);
      }
    }
  }, []);

  // --------------------------------------------------
  // INITIAL LOAD
  // --------------------------------------------------

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData, refreshKey]);

  useEffect(() => {
    fetchSubscriptionInfo();
    fetchPlans();
  }, [fetchSubscriptionInfo, fetchPlans]);

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
    fetchSubscriptionInfo();
    fetchPlans();
  };

  const goToWorkspace = () => {
    navigate("/workspace-user");
  };

  // --------------------------------------------------
  // DERIVED DASHBOARD VALUES
  // --------------------------------------------------

  const username = dashboardData.username.trim();

  const firstName = username
    ? username.split(" ")[0]
    : "there";

  const imageCount = dashboardData.noOfImg;
  const workspaceCount = dashboardData.noOfWS;

  const currentPlan = String(
    subscriptionInfo?.plan || storage?.plan || "free"
  ).toLowerCase();

  const currentPlanName =
    subscriptionInfo?.planDetails?.name ||
    PLAN_DETAILS.find((plan) => plan.id === currentPlan)?.name ||
    "Free";

  const subscription = subscriptionInfo?.subscription || {};

  const subscriptionStatus = String(
    subscription.status || ""
  ).toLowerCase();

  const isSubscriptionActive =
    subscriptionStatus === "active";

  const cancelAtPeriodEnd = Boolean(
    subscription.cancelAtPeriodEnd ||
      subscription.cancelAtCycleEnd
  );

  const periodEnd =
    subscription.currentPeriodEnd ||
    subscription.current_period_end ||
    subscription.endAt ||
    null;

  const currentBillingInterval = String(
    subscription.billingInterval || ""
  ).toLowerCase();

  const scheduledSwitch =
    subscription.scheduledSwitch &&
    typeof subscription.scheduledSwitch === "object"
      ? subscription.scheduledSwitch
      : null;

  const scheduledSwitchPlan = String(
    scheduledSwitch?.plan || ""
  ).toLowerCase();

  const scheduledSwitchInterval = String(
    scheduledSwitch?.billingInterval || ""
  ).toLowerCase();

  const scheduledSwitchDate =
    scheduledSwitch?.effectiveAt ||
    scheduledSwitch?.currentPeriodEnd ||
    periodEnd;

  const hasScheduledSwitch =
    Boolean(scheduledSwitch) &&
    Boolean(scheduledSwitchPlan) &&
    ["monthly", "yearly"].includes(scheduledSwitchInterval) &&
    !["cancelled", "failed", "completed"].includes(
      String(scheduledSwitch.status || "").toLowerCase()
    );

  /*
   * IMPORTANT:
   * The backend must verify the old Razorpay subscription status.
   * Do not infer checkout readiness from the billing date.
   *
   * Supported response fields:
   * subscription.canStartSwitchCheckout
   * OR top-level canStartSwitchCheckout
   */
  const canStartSwitchCheckout = Boolean(
    subscription.canStartSwitchCheckout ??
      subscriptionInfo?.canStartSwitchCheckout ??
      false
  );

  const isScheduledSwitchCheckoutReady =
    hasScheduledSwitch &&
    !isSubscriptionActive &&
    canStartSwitchCheckout;

  const pendingStatuses = [
    "created",
    "authenticated",
    "pending",
  ];

  const hasPendingCheckout =
    !isSubscriptionActive &&
    pendingStatuses.includes(subscriptionStatus);

  const pendingPlan = String(
    subscription.pending?.plan ||
      subscription.pendingPlan ||
      ""
  ).toLowerCase();

  const pendingBillingInterval = String(
    subscription.pending?.billingInterval || ""
  ).toLowerCase();

  const pendingSubscriptionId =
    subscription.pending?.providerSubscriptionId || "";

  const isPendingPlanCheckout =
    hasPendingCheckout &&
    Boolean(pendingSubscriptionId) &&
    ["monthly", "yearly"].includes(pendingBillingInterval);

  const isCurrentFreePlan =
    currentPlan === "free";

  const isActivePaidSubscription =
    isSubscriptionActive && currentPlan !== "free";

  const scheduledSwitchMatchesSelection = (planId) => {
    return (
      hasScheduledSwitch &&
      scheduledSwitchPlan === planId &&
      scheduledSwitchInterval === billingInterval
    );
  };

  // --------------------------------------------------
  // STORAGE STATUS
  // --------------------------------------------------

  const storageStatus = useMemo(() => {
    if (!storage) return null;

    if (storage.percentage >= 95) {
      return {
        label: "Almost full",
        className: "is-critical",
        message:
          "Your storage is almost full. Remove files you no longer need or consider a larger plan.",
      };
    }

    if (storage.percentage >= 80) {
      return {
        label: "Running low",
        className: "is-warning",
        message:
          "You're using most of your available storage. Keep an eye on your remaining space.",
      };
    }

    return {
      label: "Healthy",
      className: "is-healthy",
      message: "You have room for more creative work.",
    };
  }, [storage]);

  // --------------------------------------------------
  // WAIT FOR WEBHOOK ACTIVATION
  // --------------------------------------------------

  const pollForActivation = async (expectedPlan) => {
    if (pollingRef.current) return false;

    pollingRef.current = true;

    const delay = (milliseconds) =>
      new Promise((resolve) => setTimeout(resolve, milliseconds));

    try {
      for (let attempt = 0; attempt < 30; attempt += 1) {
        await delay(2000);

        if (!mountedRef.current) return false;

        try {
          const response = await axios.get(
            `${API_URL}/subscriptions/me`,
            { withCredentials: true }
          );

          const data = getApiPayload(response);

          if (!mountedRef.current) return false;

          setSubscriptionInfo(data);

          const latestStatus = String(
            data.subscription?.status || ""
          ).toLowerCase();

          const latestPlan = String(
            data.plan || ""
          ).toLowerCase();

          if (
            latestStatus === "active" &&
            latestPlan === expectedPlan
          ) {
            await fetchDashboardData();

            if (!mountedRef.current) return true;

            setSubscriptionMessage(
              `Your ${getPlanName(expectedPlan)} subscription is now active. Your storage has been updated.`
            );

            setSubscriptionError("");
            setBusyPlan("");

            return true;
          }

          if (
            ["halted", "cancelled", "completed", "expired"].includes(
              latestStatus
            )
          ) {
            setSubscriptionError(
              `Your subscription status is ${latestStatus}. Please refresh or contact support if you completed payment.`
            );

            setSubscriptionMessage("");
            setBusyPlan("");

            return false;
          }
        } catch (err) {
          console.error(
            "Subscription activation check failed:",
            err
          );
        }
      }

      if (mountedRef.current) {
        setBusyPlan("");

        setSubscriptionMessage(
          "Your payment was verified. We are still waiting for Razorpay to confirm subscription activation. Refresh this page in a moment to check the latest status."
        );
      }

      return false;
    } finally {
      pollingRef.current = false;
    }
  };

  // --------------------------------------------------
  // SCHEDULE PLAN SWITCH
  // --------------------------------------------------

  const handleScheduleSwitch = async (planId) => {
    if (
      switchInProgressRef.current ||
      busyPlan ||
      cancelLoading ||
      subscriptionLoading
    ) {
      return;
    }

    if (!isActivePaidSubscription || !isSubscriptionActive) {
      return;
    }

    const isSamePlanAndInterval =
      currentPlan === planId &&
      currentBillingInterval === billingInterval;

    if (isSamePlanAndInterval) return;

    if (cancelAtPeriodEnd) {
      setSubscriptionError(
        "Your subscription is already scheduled to end. Refresh your subscription status before requesting another change."
      );
      return;
    }

    if (hasScheduledSwitch) {
      setSubscriptionError(
        `A switch to ${getPlanName(scheduledSwitchPlan)} ${getBillingIntervalName(scheduledSwitchInterval)} is already scheduled.`
      );
      return;
    }

    const targetDescription =
      `${getPlanName(planId)} ${getBillingIntervalName(billingInterval)}`;

    const confirmed = window.confirm(
      `Schedule a switch to ${targetDescription}?\n\nYour current ${currentPlanName} subscription will remain active until ${formatPeriodEnd(periodEnd) || "the end of the current billing period"}. The new plan can be started after the current subscription ends.`
    );

    if (!confirmed) return;

    switchInProgressRef.current = true;

    try {
      setSwitchLoading(true);
      setBusyPlan(planId);
      setSubscriptionError("");
      setSubscriptionMessage("");

      const response = await axios.post(
        `${API_URL}/subscriptions/switch`,
        {
          plan: planId,
          billingInterval,
        },
        { withCredentials: true }
      );

      const data = getApiPayload(response);

      setSubscriptionMessage(
        data.message ||
          `Your switch to ${targetDescription} has been scheduled for the end of your current billing cycle.`
      );

      await fetchSubscriptionInfo();
      await fetchDashboardData();
    } catch (err) {
      console.error("Subscription switch scheduling failed:", err);

      setSubscriptionError(
        err.response?.data?.message ||
          "Unable to schedule your plan switch. Your current subscription has not been intentionally changed by this dashboard. Please refresh and check its status."
      );

      await fetchSubscriptionInfo();
    } finally {
      switchInProgressRef.current = false;

      if (mountedRef.current) {
        setSwitchLoading(false);
        setBusyPlan("");
      }
    }
  };

  // --------------------------------------------------
  // START OR RESUME RAZORPAY CHECKOUT
  // --------------------------------------------------

  const handleCheckout = async (planId) => {
    if (
      busyPlan ||
      cancelLoading ||
      subscriptionLoading
    ) {
      return;
    }

    if (planId === "free") return;

    if (
      isSubscriptionActive &&
      currentPlan === planId &&
      currentBillingInterval === billingInterval
    ) {
      return;
    }

    if (isSubscriptionActive) {
      await handleScheduleSwitch(planId);
      return;
    }

    if (hasScheduledSwitch && !isScheduledSwitchCheckoutReady) {
      setSubscriptionError(
        `Your switch to ${getPlanName(scheduledSwitchPlan)} ${getBillingIntervalName(scheduledSwitchInterval)} is already scheduled. Checkout will become available after Razorpay confirms that your current subscription has ended.`
      );
      return;
    }

    if (hasScheduledSwitch && isScheduledSwitchCheckoutReady) {
      if (!scheduledSwitchMatchesSelection(planId)) {
        setSubscriptionError(
          `Your scheduled replacement is ${getPlanName(scheduledSwitchPlan)} ${getBillingIntervalName(scheduledSwitchInterval)}. Please use that plan and billing interval to continue.`
        );
        return;
      }
    }

    if (hasPendingCheckout) {
      const matchesPending =
        planId === pendingPlan &&
        billingInterval === pendingBillingInterval &&
        Boolean(pendingSubscriptionId);

      if (!matchesPending) {
        setSubscriptionError(
          `You already have a pending ${pendingPlan || ""} subscription. Resume that checkout using its original billing interval.`
        );
        return;
      }
    }

    if (!availablePlans?.[planId]) {
      setSubscriptionError(
        "Plan information is unavailable. Please refresh and try again."
      );
      return;
    }

    setBusyPlan(planId);
    setSubscriptionError("");
    setSubscriptionMessage("");

    try {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          "Razorpay Checkout could not be loaded. Check your internet connection and try again."
        );
      }

      const createResponse = await axios.post(
        `${API_URL}/subscriptions/create`,
        {
          plan: planId,
          billingInterval,
        },
        { withCredentials: true }
      );

      const checkoutData = getApiPayload(createResponse);

      if (
        !checkoutData.keyId ||
        !checkoutData.subscriptionId
      ) {
        throw new Error(
          checkoutData.message ||
            "The server did not return the required Razorpay checkout details."
        );
      }

      const options = {
        key: checkoutData.keyId,
        subscription_id: checkoutData.subscriptionId,
        name: checkoutData.checkoutName || "OptiPixel",
        description:
          checkoutData.checkoutDescription ||
          `${getPlanName(planId)} Plan - ${billingInterval}`,
        prefill: checkoutData.prefill || {},
        theme: {
          color: "#ff8a50",
        },

        handler: async (paymentResponse) => {
          verificationInProgress.current = true;

          if (mountedRef.current) {
            setSubscriptionError("");

            setSubscriptionMessage(
              "Payment received. Verifying your payment securely..."
            );
          }

          try {
            const paymentId =
              paymentResponse.razorpay_payment_id;

            const subscriptionId =
              paymentResponse.razorpay_subscription_id ||
              checkoutData.subscriptionId;

            const signature =
              paymentResponse.razorpay_signature;

            if (!paymentId || !subscriptionId || !signature) {
              throw new Error(
                "Razorpay did not return all required verification details."
              );
            }

            const verifyResponse = await axios.post(
              `${API_URL}/subscriptions/verify`,
              {
                razorpay_payment_id: paymentId,
                razorpay_subscription_id: subscriptionId,
                razorpay_signature: signature,
              },
              { withCredentials: true }
            );

            const verifyData = getApiPayload(verifyResponse);

            if (verifyData.success !== true) {
              throw new Error(
                verifyData.message ||
                  "Payment verification could not be completed."
              );
            }

            if (!mountedRef.current) return;

            setSubscriptionMessage(
              verifyData.subscriptionStatus === "active"
                ? "Payment verified. Your subscription is active. Updating your storage..."
                : "Payment verified successfully. Waiting for Razorpay to confirm subscription activation..."
            );

            await pollForActivation(planId);
          } catch (verifyError) {
            console.error(
              "Payment verification failed:",
              verifyError
            );

            if (mountedRef.current) {
              setSubscriptionError(
                verifyError.response?.data?.message ||
                  verifyError.message ||
                  "Payment verification failed. Please contact support before attempting another payment."
              );

              setSubscriptionMessage("");
              setBusyPlan("");
            }
          } finally {
            verificationInProgress.current = false;
          }
        },

        modal: {
          ondismiss: () => {
            if (
              !verificationInProgress.current &&
              mountedRef.current
            ) {
              setBusyPlan("");

              setSubscriptionMessage(
                "Checkout was closed. Your pending subscription is still available to resume."
              );

              fetchSubscriptionInfo();
            }
          },
        },
      };

      const checkout = new window.Razorpay(options);

      checkout.on("payment.failed", (paymentError) => {
        console.error(
          "Razorpay payment failed:",
          paymentError
        );

        if (mountedRef.current) {
          setSubscriptionError(
            paymentError.error?.description ||
              "Payment could not be completed. Please try again."
          );

          setSubscriptionMessage("");
          setBusyPlan("");
        }
      });

      checkout.open();
    } catch (err) {
      console.error(
        "Subscription checkout failed:",
        err
      );

      if (
        err.response?.status === 409 &&
        err.response?.data?.syncRequired === true
      ) {
        if (mountedRef.current) {
          setSubscriptionMessage(
            "An existing Razorpay subscription was found. Synchronizing your subscription..."
          );

          setSubscriptionError("");
        }

        const refreshedData = await fetchSubscriptionInfo();

        const refreshedStatus = String(
          refreshedData?.subscription?.status || ""
        ).toLowerCase();

        const refreshedPlan = String(
          refreshedData?.plan || ""
        ).toLowerCase();

        if (
          refreshedStatus === "active" &&
          refreshedPlan === planId
        ) {
          await fetchDashboardData();

          if (mountedRef.current) {
            setSubscriptionMessage(
              `Your existing ${getPlanName(planId)} subscription has been synchronized successfully.`
            );

            setSubscriptionError("");
            setBusyPlan("");
          }

          return;
        }

        if (mountedRef.current) {
          setSubscriptionError(
            "Your existing Razorpay subscription could not be activated yet. Please refresh your subscription status shortly. Do not make another payment."
          );

          setSubscriptionMessage("");
          setBusyPlan("");
        }

        return;
      }

      const message =
        err.response?.data?.message ||
        err.message ||
        "Unable to start checkout. Please try again.";

      if (mountedRef.current) {
        setSubscriptionError(message);
        setBusyPlan("");

        if (err.response?.status === 409) {
          await fetchSubscriptionInfo();
        }
      }
    }
  };

  // --------------------------------------------------
  // SUBSCRIBE / SWITCH ENTRY POINT
  // --------------------------------------------------

  const handleSubscribe = async (planId) => {
    if (planId === "free") return;

    if (isSubscriptionActive && isActivePaidSubscription) {
      await handleScheduleSwitch(planId);
      return;
    }

    await handleCheckout(planId);
  };

  // --------------------------------------------------
  // CANCEL SUBSCRIPTION
  // --------------------------------------------------

  const handleCancelSubscription = async () => {
    if (
      cancelLoading ||
      !isSubscriptionActive ||
      cancelAtPeriodEnd ||
      hasScheduledSwitch
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to cancel your subscription? Your paid storage remains available until the current billing period ends."
    );

    if (!confirmed) return;

    try {
      setCancelLoading(true);

      setSubscriptionError("");
      setSubscriptionMessage("");

      const response = await axios.post(
        `${API_URL}/subscriptions/cancel`,
        {},
        { withCredentials: true }
      );

      const responseData = getApiPayload(response);

      setSubscriptionMessage(
        responseData.message ||
          "Cancellation has been scheduled for the end of your current billing period."
      );

      await fetchSubscriptionInfo();
      await fetchDashboardData();
    } catch (err) {
      console.error(
        "Subscription cancellation failed:",
        err
      );

      setSubscriptionError(
        err.response?.data?.message ||
          "Unable to cancel your subscription. Please try again."
      );
    } finally {
      setCancelLoading(false);
    }
  };

  // --------------------------------------------------
  // PLAN PRICING
  // --------------------------------------------------

  const getPlanPrice = (planId) => {
    if (!availablePlans?.[planId]) {
      return null;
    }

    const priceKey =
      billingInterval === "yearly"
        ? "yearlyPrice"
        : "monthlyPrice";

    return availablePlans[planId][priceKey];
  };

  // --------------------------------------------------
  // PLAN BUTTON CONTENT
  // --------------------------------------------------

  const getPlanButtonContent = (plan) => {
    const isCurrentPlan =
      currentPlan === plan.id;

    const isCurrentPlanAndInterval =
      isCurrentPlan &&
      currentBillingInterval === billingInterval;

    const isScheduledTarget =
      scheduledSwitchMatchesSelection(plan.id);

    const isPendingTarget =
      hasPendingCheckout &&
      plan.id === pendingPlan &&
      billingInterval === pendingBillingInterval &&
      Boolean(pendingSubscriptionId);

    if (switchLoading && busyPlan === plan.id) {
      return (
        <>
          <AutorenewIcon className="dashboard-button-spinner" />
          Scheduling switch...
        </>
      );
    }

    if (busyPlan === plan.id) {
      return (
        <>
          <AutorenewIcon className="dashboard-button-spinner" />
          Processing...
        </>
      );
    }

    if (plan.id === "free" && isCurrentFreePlan) {
      return (
        <>
          <CheckCircleOutlineIcon />
          Current plan
        </>
      );
    }

    if (
      isCurrentPlanAndInterval &&
      isSubscriptionActive
    ) {
      return (
        <>
          <CheckCircleOutlineIcon />
          Your current plan
        </>
      );
    }

    if (isScheduledTarget && isSubscriptionActive) {
      return (
        <>
          <CheckCircleOutlineIcon />
          Switch scheduled
        </>
      );
    }

    if (isScheduledTarget && isScheduledSwitchCheckoutReady) {
      return (
        <>
          <CreditCardOutlinedIcon />
          Continue to checkout
        </>
      );
    }

    if (hasScheduledSwitch) {
      return (
        <>
          <LockOutlinedIcon />
          Switch already scheduled
        </>
      );
    }

    if (isPendingTarget) {
      return (
        <>
          <CreditCardOutlinedIcon />
          Resume {plan.name} Checkout
        </>
      );
    }

    if (hasPendingCheckout) {
      return (
        <>
          <LockOutlinedIcon />
          Checkout in progress
        </>
      );
    }

    if (isSubscriptionActive && isActivePaidSubscription) {
      return (
        <>
          <AutorenewIcon />
          Switch to {plan.name}
        </>
      );
    }

    if (plan.id === "free") {
      return (
        <>
          <CheckCircleOutlineIcon />
          Free plan
        </>
      );
    }

    return (
      <>
        <CreditCardOutlinedIcon />
        Choose {plan.name}
      </>
    );
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="dashboard-page">
      {/* TOPBAR */}

      <div className="dashboard-topbar">
        <div className="dashboard-brand-context">
          <span className="dashboard-brand-mark">O</span>
          <span>OPTIPIXEL</span>
          <span className="dashboard-context-divider">/</span>
          <span className="dashboard-context-current">
            YOUR SPACE
          </span>
        </div>

        <button
          type="button"
          className="dashboard-icon-button"
          onClick={handleRefresh}
          disabled={
            isLoading ||
            plansLoading ||
            subscriptionLoading
          }
          aria-label="Refresh dashboard"
          title="Refresh dashboard"
        >
          <RefreshIcon
            className={
              isLoading ||
              plansLoading ||
              subscriptionLoading
                ? "dashboard-spinning"
                : ""
            }
          />
        </button>
      </div>

      {/* WELCOME SECTION */}

      <section className="dashboard-welcome">
        <div className="dashboard-welcome-copy">
          <span className="dashboard-greeting-label">
            YOUR CREATIVE SPACE
          </span>

          <h1>
            Make room
            <br />
            for <span>good ideas.</span>
          </h1>

          <p>
            {isLoading
              ? "Getting your creative space ready..."
              : `Welcome back${username ? `, ${firstName}` : ""}. Pick up where your creativity left off.`}
          </p>

          <button
            type="button"
            className="dashboard-create-link"
            onClick={goToWorkspace}
          >
            <span>Explore your workspaces</span>
            <ArrowOutwardIcon />
          </button>
        </div>

        <div
          className="dashboard-welcome-art"
          aria-hidden="true"
        >
          <div className="dashboard-art-orbit dashboard-art-orbit-one" />
          <div className="dashboard-art-orbit dashboard-art-orbit-two" />

          <div className="dashboard-art-core">
            <span>O</span>
          </div>

          <div className="dashboard-art-caption">
            <span>CREATE</span>
            <span>WITHOUT LIMITS.</span>
          </div>

          <span className="dashboard-art-spark dashboard-art-spark-one">
            ✳
          </span>

          <span className="dashboard-art-spark dashboard-art-spark-two">
            ✳
          </span>
        </div>

        <span
          className="dashboard-welcome-index"
          aria-hidden="true"
        >
          01 — CREATIVE STUDIO
        </span>
      </section>

      {/* OVERVIEW STRIP */}

      <section className="dashboard-overview-strip">
        <div className="dashboard-overview-item">
          <FolderOutlinedIcon />

          <span className="dashboard-overview-value">
            {isLoading ? "—" : workspaceCount}
          </span>

          <span className="dashboard-overview-label">
            Workspaces
          </span>
        </div>

        <span className="dashboard-overview-separator" />

        <div className="dashboard-overview-item">
          <CollectionsOutlinedIcon />

          <span className="dashboard-overview-value">
            {isLoading ? "—" : imageCount}
          </span>

          <span className="dashboard-overview-label">
            Images stored
          </span>
        </div>

        <span className="dashboard-overview-spacer" />

        <button
          type="button"
          className="dashboard-overview-action"
          onClick={goToWorkspace}
        >
          <AddIcon />
          <span>Open workspace</span>
          <ArrowOutwardIcon className="dashboard-action-arrow" />
        </button>
      </section>

      {/* DASHBOARD ERROR */}

      {error && (
        <div
          className="dashboard-error"
          role="alert"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={handleRefresh}
          >
            <RefreshIcon />
            Retry
          </button>
        </div>
      )}

      {/* STORAGE OVERVIEW */}

      <section className="dashboard-storage-section">
        <div className="dashboard-storage-heading">
          <div>
            <span className="dashboard-gallery-kicker">
              YOUR STORAGE
            </span>

            <h2>
              Space for every <span>idea.</span>
            </h2>

            <p>
              A clear view of your cloud storage and creative capacity.
            </p>
          </div>

          <div className="dashboard-plan-badge">
            <WorkspacePremiumOutlinedIcon />

            <span>
              {subscriptionLoading
                ? "Loading plan"
                : `${currentPlanName} plan`}
            </span>
          </div>
        </div>

        <div className="dashboard-storage-card">
          <div className="dashboard-storage-main">
            <div className="dashboard-storage-topline">
              <div className="dashboard-storage-title">
                <span className="dashboard-storage-icon">
                  <StorageOutlinedIcon />
                </span>

                <div>
                  <span className="dashboard-storage-label">
                    STORAGE USAGE
                  </span>

                  <h3>
                    {isLoading || !storage
                      ? "—"
                      : `${formatBytes(storage.usedBytes)} of ${formatBytes(storage.limitBytes)}`}
                  </h3>
                </div>
              </div>

              {storage && !isLoading && (
                <span
                  className={`dashboard-storage-status ${storageStatus?.className || ""}`}
                >
                  <span className="dashboard-status-dot" />
                  {storageStatus?.label}
                </span>
              )}
            </div>

            <div
              className="dashboard-storage-track"
              role="progressbar"
              aria-label="Storage used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                storage
                  ? Math.round(storage.percentage)
                  : 0
              }
            >
              <div
                className={`dashboard-storage-progress ${
                  storage?.percentage >= 95
                    ? "is-critical"
                    : storage?.percentage >= 80
                    ? "is-warning"
                    : ""
                }`}
                style={{
                  width:
                    isLoading || !storage
                      ? "0%"
                      : `${storage.percentage}%`,
                }}
              />
            </div>

            <div className="dashboard-storage-metrics">
              <div>
                <span className="dashboard-storage-metric-value">
                  {isLoading || !storage
                    ? "—"
                    : `${storage.percentage.toFixed(1)}%`}
                </span>

                <span className="dashboard-storage-metric-label">
                  Used
                </span>
              </div>

              <div>
                <span className="dashboard-storage-metric-value">
                  {isLoading || !storage
                    ? "—"
                    : formatBytes(storage.remainingBytes)}
                </span>

                <span className="dashboard-storage-metric-label">
                  Available
                </span>
              </div>

              <div>
                <span className="dashboard-storage-metric-value">
                  {isLoading || !storage
                    ? "—"
                    : formatBytes(storage.limitBytes)}
                </span>

                <span className="dashboard-storage-metric-label">
                  Total capacity
                </span>
              </div>
            </div>

            {!isLoading &&
              storage &&
              storage.initialized === false && (
                <div className="dashboard-storage-notice is-warning">
                  <span>
                    Storage usage is being prepared. Refresh this page shortly.
                  </span>
                </div>
              )}

            {!isLoading &&
              storage &&
              storage.initialized !== false && (
                <div
                  className={`dashboard-storage-notice ${
                    storageStatus?.className || ""
                  }`}
                >
                  <CheckCircleOutlineIcon />
                  <span>{storageStatus?.message}</span>
                </div>
              )}
          </div>

          <div className="dashboard-storage-side">
            <div className="dashboard-storage-side-icon">
              <CloudUploadOutlinedIcon />
            </div>

            <span className="dashboard-storage-side-kicker">
              YOUR CREATIVE LIBRARY
            </span>

            <h3>
              More space.
              <br />
              More possibilities.
            </h3>

            <p>
              Your images are stored securely so you can focus on creating.
            </p>

            <button
              type="button"
              className="dashboard-storage-manage"
              onClick={goToWorkspace}
            >
              <span>Manage your files</span>
              <ArrowOutwardIcon />
            </button>
          </div>
        </div>
      </section>

      {/* SUBSCRIPTION PLANS */}

      <section
        className="dashboard-plans-section"
        id="dashboard-plans"
      >
        <div className="dashboard-plans-heading">
          <div>
            <span className="dashboard-gallery-kicker">
              FIND YOUR ROOM TO GROW
            </span>

            <h2>
              Plans for every <span>scale.</span>
            </h2>

            <p>
              Choose the storage capacity that suits your creative library.
            </p>
          </div>

          <div className="dashboard-billing-toggle">
            <button
              type="button"
              className={
                billingInterval === "monthly"
                  ? "is-selected"
                  : ""
              }
              onClick={() => setBillingInterval("monthly")}
              disabled={
                Boolean(busyPlan) ||
                hasPendingCheckout ||
                hasScheduledSwitch
              }
            >
              Monthly
            </button>

            <button
              type="button"
              className={
                billingInterval === "yearly"
                  ? "is-selected"
                  : ""
              }
              onClick={() => setBillingInterval("yearly")}
              disabled={
                Boolean(busyPlan) ||
                hasPendingCheckout ||
                hasScheduledSwitch
              }
            >
              Yearly
              <span>Save more</span>
            </button>
          </div>
        </div>

        {/* SUBSCRIPTION FEEDBACK */}

        {(subscriptionError || subscriptionMessage) && (
          <div
            className={`dashboard-subscription-feedback ${
              subscriptionError
                ? "is-error"
                : "is-success"
            }`}
            role={
              subscriptionError
                ? "alert"
                : "status"
            }
          >
            <div className="dashboard-subscription-feedback-copy">
              {subscriptionError ? (
                <CloseIcon />
              ) : (
                <CheckCircleOutlineIcon />
              )}

              <span>
                {subscriptionError || subscriptionMessage}
              </span>
            </div>

            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => {
                setSubscriptionError("");
                setSubscriptionMessage("");
              }}
            >
              <CloseIcon />
            </button>
          </div>
        )}

        {/* SUBSCRIPTION STATUS */}

        {subscriptionLoading ? (
          <div className="dashboard-subscription-loading">
            <AutorenewIcon className="dashboard-button-spinner" />
            <span>Checking your subscription...</span>
          </div>
        ) : (
          <>
            {isSubscriptionActive && (
              <div className="dashboard-subscription-status">
                <div className="dashboard-subscription-status-icon">
                  <CheckCircleOutlineIcon />
                </div>

                <div className="dashboard-subscription-status-copy">
                  <strong>
                    {currentPlanName} subscription active
                  </strong>

                  <span>
                    {hasScheduledSwitch
                      ? `Your switch to ${getPlanName(scheduledSwitchPlan)} ${getBillingIntervalName(scheduledSwitchInterval)} is scheduled for ${formatPeriodEnd(scheduledSwitchDate) || "the end of your current billing period"}. Your existing plan and storage remain active until then.`
                      : cancelAtPeriodEnd
                      ? `Your subscription is scheduled to end${periodEnd ? ` on ${formatPeriodEnd(periodEnd)}` : " at the end of this billing period"}. Your current plan remains available until then.`
                      : `Your ${currentPlanName} plan is active (${getBillingIntervalName(currentBillingInterval)} billing) and your paid storage is available.`}
                  </span>
                </div>

                {!cancelAtPeriodEnd && !hasScheduledSwitch && (
                  <button
                    type="button"
                    className="dashboard-cancel-button"
                    onClick={handleCancelSubscription}
                    disabled={cancelLoading}
                  >
                    {cancelLoading
                      ? "Processing..."
                      : "Cancel plan"}
                  </button>
                )}
              </div>
            )}

            {hasScheduledSwitch && !isSubscriptionActive && (
              <div className="dashboard-subscription-pending">
                <AutorenewIcon className="dashboard-button-spinner" />

                <div>
                  <strong>
                    {isScheduledSwitchCheckoutReady
                      ? "Your previous subscription has ended"
                      : "Your plan switch is scheduled"}
                  </strong>

                  <span>
                    {isScheduledSwitchCheckoutReady
                      ? `Razorpay has confirmed that your previous subscription has ended. Continue to checkout for your scheduled ${getPlanName(scheduledSwitchPlan)} ${getBillingIntervalName(scheduledSwitchInterval)} plan.`
                      : `Your scheduled replacement is ${getPlanName(scheduledSwitchPlan)} ${getBillingIntervalName(scheduledSwitchInterval)}. Checkout will become available after Razorpay confirms the previous subscription has ended.`}
                  </span>
                </div>

                {isScheduledSwitchCheckoutReady ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBillingInterval(scheduledSwitchInterval);
                      setSubscriptionError("");
                      setSubscriptionMessage(
                        "Your scheduled replacement is ready. Continue using its plan card below."
                      );
                    }}
                  >
                    <CreditCardOutlinedIcon />
                    Ready for checkout
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      fetchSubscriptionInfo();
                      fetchDashboardData();
                    }}
                  >
                    <RefreshIcon />
                    Refresh status
                  </button>
                )}
              </div>
            )}

            {hasPendingCheckout && (
              <div className="dashboard-subscription-pending">
                <AutorenewIcon className="dashboard-button-spinner" />

                <div>
                  <strong>
                    Subscription awaiting confirmation
                  </strong>

                  <span>
                    {pendingPlan
                      ? `Your ${pendingPlan} subscription is awaiting checkout or activation.`
                      : "A subscription checkout is already in progress."}{" "}
                    {isPendingPlanCheckout
                      ? `Use the Resume ${getPlanName(pendingPlan)} Checkout button below to continue your existing checkout.`
                      : "Refresh your subscription status to check the latest details."}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    fetchSubscriptionInfo();
                    fetchDashboardData();
                  }}
                >
                  <RefreshIcon />
                  Refresh status
                </button>
              </div>
            )}
          </>
        )}

        {/* PLAN CARDS */}

        {plansLoading ? (
          <div className="dashboard-subscription-loading">
            <AutorenewIcon className="dashboard-button-spinner" />
            <span>Loading available plans...</span>
          </div>
        ) : availablePlans ? (
          <div className="dashboard-plans-grid">
            {PLAN_DETAILS.map((plan) => {
              const isCurrentPlan =
                currentPlan === plan.id;

              const price = getPlanPrice(plan.id);

              const isBusy =
                busyPlan === plan.id;

              const isCurrentFree =
                plan.id === "free" && isCurrentFreePlan;

              const isPendingPlan =
                hasPendingCheckout &&
                plan.id === pendingPlan &&
                billingInterval === pendingBillingInterval &&
                Boolean(pendingSubscriptionId);

              const isCurrentActivePlan =
                isCurrentPlan &&
                isSubscriptionActive &&
                currentBillingInterval === billingInterval;

              const isScheduledTarget =
                scheduledSwitchMatchesSelection(plan.id);

              const isDifferentFromCurrent =
                currentPlan !== plan.id ||
                currentBillingInterval !== billingInterval;

              const shouldScheduleSwitch =
                isActivePaidSubscription &&
                isDifferentFromCurrent &&
                !hasScheduledSwitch &&
                !cancelAtPeriodEnd;

              const canContinueScheduledCheckout =
                isScheduledTarget &&
                isScheduledSwitchCheckoutReady;

              const isLockedByScheduledSwitch =
                hasScheduledSwitch &&
                !isScheduledTarget;

              const isLockedByCancellation =
                cancelAtPeriodEnd &&
                !hasScheduledSwitch;

              const buttonDisabled =
                isBusy ||
                Boolean(busyPlan) ||
                cancelLoading ||
                switchLoading ||
                subscriptionLoading ||
                (
                  hasPendingCheckout &&
                  !isPendingPlan &&
                  !isCurrentFree
                ) ||
                isCurrentActivePlan ||
                isCurrentFree ||
                plan.id === "free" ||
                price === null ||
                price === undefined ||
                isLockedByScheduledSwitch ||
                isLockedByCancellation ||
                (
                  isSubscriptionActive &&
                  !shouldScheduleSwitch &&
                  !isCurrentActivePlan
                ) ||
                (
                  hasScheduledSwitch &&
                  !canContinueScheduledCheckout
                );

              return (
                <article
                  className={`dashboard-plan-card ${
                    isCurrentPlan ? "is-current" : ""
                  } ${
                    plan.id === "pro"
                      ? "is-featured"
                      : ""
                  }`}
                  key={plan.id}
                >
                  <div className="dashboard-plan-card-top">
                    <span className="dashboard-plan-name">
                      {plan.name}
                    </span>

                    {isCurrentActivePlan && (
                      <span className="dashboard-plan-current-label">
                        CURRENT PLAN
                      </span>
                    )}

                    {isScheduledTarget && (
                      <span className="dashboard-plan-current-label">
                        {isScheduledSwitchCheckoutReady
                          ? "SCHEDULED PLAN"
                          : "SWITCH SCHEDULED"}
                      </span>
                    )}

                    {!isCurrentPlan &&
                      !isScheduledTarget &&
                      plan.id === "pro" && (
                        <span className="dashboard-plan-popular-label">
                          POPULAR
                        </span>
                      )}
                  </div>

                  <div className="dashboard-plan-price">
                    <h3>
                      {plan.id === "free"
                        ? "Free"
                        : price === null ||
                          price === undefined
                        ? "—"
                        : formatPrice(price)}
                    </h3>

                    {plan.id !== "free" && (
                      <span>
                        /{" "}
                        {billingInterval === "yearly"
                          ? "year"
                          : "month"}
                      </span>
                    )}
                  </div>

                  <span className="dashboard-plan-capacity">
                    {plan.capacity} storage
                  </span>

                  <p className="dashboard-plan-description">
                    {plan.description}
                  </p>

                  <div className="dashboard-plan-divider" />

                  <ul className="dashboard-plan-features">
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <CheckCircleOutlineIcon />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className={`dashboard-plan-button ${
                      isCurrentActivePlan || isCurrentFree
                        ? "is-active"
                        : ""
                    } ${
                      isBusy
                        ? "is-loading"
                        : ""
                    } ${
                      isPendingPlan || canContinueScheduledCheckout
                        ? "is-resume"
                        : ""
                    }`}
                    disabled={buttonDisabled}
                    onClick={() => handleSubscribe(plan.id)}
                  >
                    {getPlanButtonContent(plan)}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="dashboard-plans-error">
            <p>
              Subscription plans could not be loaded.
            </p>

            <button
              type="button"
              onClick={() => {
                setSubscriptionError("");
                fetchPlans();
              }}
            >
              <RefreshIcon />
              Try again
            </button>
          </div>
        )}

        <p className="dashboard-payment-note">
          <LockOutlinedIcon />
          Secure checkout powered by Razorpay. Payments are processed in INR.
        </p>
      </section>

      {/* RECENT IMAGE GALLERY */}

      <section className="dashboard-gallery-section">
        <div className="dashboard-gallery-heading">
          <div>
            <span className="dashboard-gallery-kicker">
              A LITTLE OF WHAT YOU'VE MADE
            </span>

            <h2>
              Recently in your space<span>.</span>
            </h2>

            <p>
              Your latest uploads, all in one place.
            </p>
          </div>

          <button
            type="button"
            className="dashboard-gallery-view"
            onClick={goToWorkspace}
          >
            <span>View all work</span>
            <ArrowForwardIcon />
          </button>
        </div>

        {isLoading ? (
          <div className="dashboard-gallery-grid dashboard-gallery-loading">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                className={`dashboard-gallery-skeleton skeleton-${index + 1}`}
                key={index}
              />
            ))}
          </div>
        ) : error ? (
          <div className="dashboard-gallery-empty">
            <div className="dashboard-gallery-empty-art">
              <ImageOutlinedIcon />
            </div>

            <h3>
              Your gallery couldn't load.
            </h3>

            <p>
              Try refreshing to bring your uploads back.
            </p>

            <button
              type="button"
              onClick={handleRefresh}
            >
              Try again
              <ArrowForwardIcon />
            </button>
          </div>
        ) : recentImages.length > 0 ? (
          <div className="dashboard-gallery-grid">
            {recentImages.slice(0, 6).map((image, index) => (
              <a
                className={`dashboard-gallery-item gallery-item-${index + 1}`}
                href={`${API_URL}/load/${encodeURIComponent(image.name)}`}
                target="_blank"
                rel="noreferrer"
                key={`${image.name}-${index}`}
                title={`Open ${image.name}`}
              >
                <img
                  src={`${API_URL}/load/${encodeURIComponent(image.name)}`}
                  alt={image.name}
                  loading={index < 2 ? "eager" : "lazy"}
                  onError={(event) => {
                    event.currentTarget.style.display = "none";

                    event.currentTarget.parentElement.classList.add(
                      "dashboard-image-unavailable"
                    );
                  }}
                />

                <div className="dashboard-gallery-overlay">
                  <div className="dashboard-gallery-image-info">
                    <span className="dashboard-gallery-image-name">
                      {image.name}
                    </span>

                    <span className="dashboard-gallery-image-date">
                      <AccessTimeIcon />
                      {formatDate(image.date)}
                    </span>
                  </div>

                  <span className="dashboard-gallery-open">
                    <ArrowOutwardIcon />
                  </span>
                </div>

                <div className="dashboard-gallery-fallback">
                  <ImageOutlinedIcon />
                  <span>Preview unavailable</span>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="dashboard-gallery-empty">
            <div className="dashboard-gallery-empty-art">
              <ImageOutlinedIcon />
            </div>

            <span className="dashboard-gallery-kicker">
              A BLANK CANVAS
            </span>

            <h3>
              Every great collection starts somewhere.
            </h3>

            <p>
              Your uploaded images will find their place here.
              Create a workspace and add your first image.
            </p>

            <button
              type="button"
              onClick={goToWorkspace}
            >
              <AddIcon />
              <span>Explore workspaces</span>
              <ArrowOutwardIcon />
            </button>
          </div>
        )}
      </section>

      {/* FOOTER */}

      <footer className="dashboard-footer">
        <span>OPTIPIXEL</span>
        <span className="dashboard-footer-dot">•</span>
        <span>YOUR SPACE. YOUR PERSPECTIVE.</span>
      </footer>
    </div>
  );
};

export default Dashboard;
