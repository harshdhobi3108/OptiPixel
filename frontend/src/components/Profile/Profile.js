
import React, { useState, useEffect, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import { UserContext } from "../../context/UserContext";
import ProfileForm from "./ProfileForm";

import "./Profile.css";

import {
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  ChevronRight,
  CircleUserRound,
  FolderOpen,
  Image,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  HardDrive,
  Crown,
  CalendarDays,
  CreditCard,
  CheckCircle2,
  Clock3,
} from "lucide-react";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const PLAN_LIMITS = {
  free: 500 * 1024 * 1024,
  pro: 5 * 1024 * 1024 * 1024,
  business: 20 * 1024 * 1024 * 1024,
};

const formatBytes = (bytes) => {
  const value = Number(bytes) || 0;

  if (value <= 0) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );

  return `${(value / Math.pow(1024, index)).toFixed(
    index === 0 ? 0 : 2
  )} ${units[index]}`;
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Not available";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const capitalize = (value) => {
  if (!value) return "Free";

  return String(value).charAt(0).toUpperCase() +
    String(value).slice(1).toLowerCase();
};

const Profile = () => {
  const { user, setUser } = useContext(UserContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showProfileForm, setShowProfileForm] = useState(false);

  const [dashboardData, setDashboardData] = useState(null);
  const [subscriptionInfo, setSubscriptionInfo] = useState(null);

  useEffect(() => {
    let active = true;

    const fetchProfileData = async () => {
      try {
        setLoading(true);
        setError("");

        const [userResult, dashboardResult, subscriptionResult] =
          await Promise.allSettled([
            axios.get(`${API_URL}/user`, {
              withCredentials: true,
            }),

            axios.get(`${API_URL}/pic/dashboard`, {
              withCredentials: true,
            }),

            axios.get(`${API_URL}/subscriptions/me`, {
              withCredentials: true,
            }),
          ]);

        if (!active) return;

        if (userResult.status === "fulfilled") {
          setUser(userResult.value.data?.data || null);
        } else {
          throw userResult.reason;
        }

        if (dashboardResult.status === "fulfilled") {
          setDashboardData(
            dashboardResult.value.data?.data || null
          );
        } else {
          console.error(
            "Dashboard information fetch failed:",
            dashboardResult.reason
          );
        }

        if (subscriptionResult.status === "fulfilled") {
          const responseData = subscriptionResult.value.data;

          setSubscriptionInfo(
            responseData?.data?.subscription ||
              responseData?.subscription ||
              responseData?.data ||
              null
          );
        } else {
          console.error(
            "Subscription information fetch failed:",
            subscriptionResult.reason
          );
        }
      } catch (err) {
        console.error("Profile fetch failed:", err);

        if (active) {
          setError(
            err.response?.data?.message ||
              "We couldn't load your account information."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProfileData();

    return () => {
      active = false;
    };
  }, [setUser]);

  useEffect(() => {
    if (!showProfileForm) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowProfileForm(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [showProfileForm]);

  const firstName = user?.firstName || "";
  const lastName = user?.lastName || "";
  const fullName = `${firstName} ${lastName}`.trim() || "Your Account";

  const initials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "U";

  const workspaceCount =
    Number(
      dashboardData?.noOfWS ??
      user?.WScount
    ) || 0;

  const imageCount =
    Number(
      dashboardData?.noOfImg ??
      user?.img_count
    ) || 0;

  // ---------------------------------------------
  // STORAGE INFORMATION
  // ---------------------------------------------

  const storage = useMemo(() => {
    const dashboard = dashboardData || {};

    const storageData =
      dashboard.storage ||
      dashboard.storageDetails ||
      {};

    const plan = String(
      storageData.plan ||
      dashboard.plan ||
      user?.plan ||
      "free"
    ).toLowerCase();

    const limitBytes = Number(
      storageData.limitBytes ??
      storageData.storageLimitBytes ??
      dashboard.storageLimitBytes ??
      user?.storageLimitBytes ??
      PLAN_LIMITS[plan] ??
      PLAN_LIMITS.free
    );

    const usedBytes = Number(
      storageData.usedBytes ??
      storageData.storageUsedBytes ??
      dashboard.storageUsedBytes ??
      user?.storageUsedBytes ??
      0
    );

    const remainingBytes = Math.max(
      0,
      Number(
        storageData.remainingBytes ??
        Math.max(0, limitBytes - usedBytes)
      )
    );

    const calculatedPercentage =
      limitBytes > 0
        ? (usedBytes / limitBytes) * 100
        : 0;

    const usagePercentage = Math.min(
      100,
      Math.max(
        0,
        Number(
          storageData.usagePercentage ??
          storageData.usagePercent ??
          calculatedPercentage
        )
      )
    );

    return {
      plan,
      limitBytes,
      usedBytes,
      remainingBytes,
      usagePercentage,
      initialized:
        storageData.initialized ??
        storageData.storageUsageInitialized ??
        dashboard.storageUsageInitialized ??
        user?.storageUsageInitialized ??
        false,
    };
  }, [dashboardData, user]);

  // ---------------------------------------------
  // SUBSCRIPTION INFORMATION
  // ---------------------------------------------

  const subscription = useMemo(() => {
    const data = subscriptionInfo || {};

    const userSubscription = user?.subscription || {};

    const plan = String(
      data.plan ||
      data.currentPlan ||
      user?.plan ||
      storage.plan ||
      "free"
    ).toLowerCase();

    const status = String(
      data.status ||
      userSubscription.status ||
      (plan === "free" ? "free" : "inactive")
    ).toLowerCase();

    const billingInterval =
      data.billingInterval ||
      userSubscription.billingInterval ||
      null;

    const currentPeriodEnd =
      data.currentPeriodEnd ||
      userSubscription.currentPeriodEnd ||
      null;

    const cancelAtCycleEnd = Boolean(
      data.cancelAtCycleEnd ??
      data.cancelAtPeriodEnd ??
      userSubscription.cancelAtCycleEnd ??
      userSubscription.cancelAtPeriodEnd ??
      false
    );

    const scheduledSwitch =
      data.scheduledSwitch ||
      userSubscription.scheduledSwitch ||
      null;

    const hasScheduledSwitch =
      Boolean(
        scheduledSwitch?.plan &&
        scheduledSwitch?.billingInterval &&
        !["cancelled", "failed", "completed"].includes(
          String(scheduledSwitch?.status || "").toLowerCase()
        )
      );

    return {
      plan,
      status,
      billingInterval,
      currentPeriodEnd,
      cancelAtCycleEnd,
      scheduledSwitch,
      hasScheduledSwitch,
    };
  }, [subscriptionInfo, user, storage.plan]);

  const closeProfileForm = () => setShowProfileForm(false);

  const openDashboard = () => navigate("/");

  if (loading) {
    return (
      <div className="op-profile-state op-profile-loading">
        <div className="op-profile-loader" />
        <span>Preparing your profile</span>
        <small>Getting your creative space ready.</small>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="op-profile-state op-profile-error">
        <div className="op-profile-error-icon">
          <CircleUserRound size={25} />
        </div>

        <span className="op-profile-overline">PROFILE UNAVAILABLE</span>
        <h2>Something got in the way.</h2>
        <p>{error}</p>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="op-profile-retry"
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="op-profile-page">
      <div className="op-profile-shell">

        {/* Editorial page heading */}

        <header className="op-profile-heading">
          <div className="op-profile-heading-copy">
            <div className="op-profile-breadcrumb">
              <span>OPTIPIXEL</span>
              <ChevronRight size={13} />
              <span>PERSONAL SPACE</span>
            </div>

            <span className="op-profile-kicker">
              <span className="op-profile-kicker-line" />
              YOUR CREATIVE IDENTITY
            </span>

            <h1>
              A little more
              <br />
              <em>about you.</em>
            </h1>

            <p>
              Your details, your projects, your corner of OptiPixel.
              <br className="op-profile-desktop-break" />
              Everything that makes this space yours.
            </p>
          </div>

          <div className="op-profile-heading-action">
            <span className="op-profile-heading-index">
              01 / ACCOUNT
            </span>

            <button
              type="button"
              className="op-profile-edit-button"
              onClick={() => setShowProfileForm(true)}
            >
              <Pencil size={15} />
              Edit profile
              <ArrowUpRight size={15} />
            </button>
          </div>

          <div
            className="op-profile-heading-decoration"
            aria-hidden="true"
          >
            <span>OP</span>
            <div />
          </div>
        </header>

        {/* Main profile composition */}

        <div className="op-profile-layout">

          {/* Identity card */}

          <section className="op-profile-card">
            <div className="op-profile-cover">
              <div className="op-profile-cover-top">
                <span className="op-profile-cover-label">
                  <span className="op-profile-cover-dot" />
                  MEMBER PROFILE
                </span>
                <span className="op-profile-cover-number">
                  OP—001
                </span>
              </div>

              <div
                className="op-profile-cover-art"
                aria-hidden="true"
              >
                <div className="op-profile-cover-ring op-ring-one" />
                <div className="op-profile-cover-ring op-ring-two" />
                <div className="op-profile-cover-ring op-ring-three" />
                <span>CREATE</span>
              </div>

              <div className="op-profile-cover-bottom">
                <span>IDEAS INTO SOMETHING REAL.</span>
                <Sparkles size={15} />
              </div>
            </div>

            <div className="op-profile-identity">
              <div className="op-profile-avatar">
                {initials}
                <span className="op-profile-avatar-status" />
              </div>

              <div className="op-profile-identity-content">
                <div className="op-profile-name-row">
                  <h2>{fullName}</h2>
                  <BadgeCheck
                    size={18}
                    className="op-profile-verified-icon"
                    aria-label="Profile"
                  />
                </div>

                <span className="op-profile-member-label">
                  Part of the OptiPixel community
                </span>
              </div>

              <button
                type="button"
                className="op-profile-identity-edit"
                onClick={() => setShowProfileForm(true)}
                aria-label="Edit profile"
              >
                <Pencil size={15} />
              </button>
            </div>

            <div className="op-profile-divider" />

            <div className="op-profile-section-heading">
              <div>
                <span className="op-profile-overline">
                  THE BASICS
                </span>
                <h3>Your information</h3>
              </div>
              <span className="op-profile-section-count">
                01—03
              </span>
            </div>

            <div className="op-profile-information">
              <div className="op-profile-information-item">
                <div className="op-profile-information-icon">
                  <Mail size={17} />
                </div>

                <div className="op-profile-information-text">
                  <span>Email address</span>
                  <strong>{user?.email || "Not provided"}</strong>
                </div>
              </div>

              <div className="op-profile-information-item">
                <div className="op-profile-information-icon">
                  <CircleUserRound size={17} />
                </div>

                <div className="op-profile-information-text">
                  <span>Username</span>
                  <strong>{user?.username || "Not provided"}</strong>
                </div>
              </div>

              <div className="op-profile-information-item">
                <div className="op-profile-information-icon">
                  <ShieldCheck size={17} />
                </div>

                <div className="op-profile-information-text">
                  <span>Account status</span>
                  <strong className="op-profile-account-status">
                    <span />
                    Active
                  </strong>
                </div>
              </div>
            </div>

            <div className="op-profile-card-footer">
              <div className="op-profile-footer-icon">
                <ShieldCheck size={17} />
              </div>

              <div>
                <strong>Your space. Your rules.</strong>
                <p>Your personal information stays yours.</p>
              </div>

              <span className="op-profile-footer-mark">OP.</span>
            </div>
          </section>

          {/* Activity and overview */}

          <section className="op-profile-overview">
            <div className="op-profile-overview-intro">
              <div>
                <span className="op-profile-overline">
                  YOUR ACTIVITY / 2026
                </span>
                <h2>
                  Your work,
                  <br />
                  <em>taking shape.</em>
                </h2>
                <p>
                  A glimpse of everything you've been building inside
                  OptiPixel.
                </p>
              </div>

              <div
                className="op-profile-overview-mark"
                aria-hidden="true"
              >
                <BriefcaseBusiness size={25} />
                <span>YOUR SPACE</span>
              </div>
            </div>

            {/* Activity statistics */}

            <div className="op-profile-stats">
              <button
                type="button"
                className="op-profile-stat-card op-profile-workspace-stat"
                onClick={() => navigate("/workspace-user")}
              >
                <div className="op-profile-stat-top">
                  <span className="op-profile-stat-index">
                    01 / PROJECTS
                  </span>
                  <ArrowUpRight
                    size={19}
                    className="op-profile-stat-arrow"
                  />
                </div>

                <div className="op-profile-stat-icon">
                  <FolderOpen size={21} />
                </div>

                <div className="op-profile-stat-number">
                  {workspaceCount.toLocaleString()}
                  <span>+</span>
                </div>

                <span className="op-profile-stat-title">
                  Workspaces
                </span>
                <span className="op-profile-stat-caption">
                  Your organized projects
                </span>

                <div className="op-profile-stat-bottom-line" />
              </button>

              <div className="op-profile-stat-card op-profile-image-stat">
                <div className="op-profile-stat-top">
                  <span className="op-profile-stat-index">
                    02 / LIBRARY
                  </span>
                  <span className="op-profile-stat-tag">
                    COLLECTED
                  </span>
                </div>

                <div className="op-profile-stat-icon">
                  <Image size={21} />
                </div>

                <div className="op-profile-stat-number">
                  {imageCount.toLocaleString()}
                  <span>+</span>
                </div>

                <span className="op-profile-stat-title">
                  Images stored
                </span>
                <span className="op-profile-stat-caption">
                  Across your workspaces
                </span>

                <div className="op-profile-stat-bottom-line" />
              </div>
            </div>

            {/* Storage and subscription overview */}

            <section className="op-profile-plan-panel">

              <div className="op-profile-plan-heading">
                <div>
                  <span className="op-profile-overline">
                    ACCOUNT / RESOURCES
                  </span>
                  <h3>Storage & subscription</h3>
                  <p>
                    Your plan, available space and subscription details.
                  </p>
                </div>

                <div className="op-profile-plan-heading-icon">
                  <HardDrive size={22} />
                </div>
              </div>

              {/* Current plan */}

              <div className="op-profile-current-plan">
                <div className="op-profile-current-plan-icon">
                  <Crown size={21} />
                </div>

                <div className="op-profile-current-plan-details">
                  <span>CURRENT PLAN</span>
                  <h4>{capitalize(subscription.plan)}</h4>
                  <p>
                    {subscription.billingInterval
                      ? `${capitalize(subscription.billingInterval)} billing`
                      : "Default account plan"}
                  </p>
                </div>

                <span
                  className={`op-profile-subscription-status op-status-${subscription.status}`}
                >
                  <span />
                  {capitalize(subscription.status)}
                </span>
              </div>

              {/* Storage usage */}

              <div className="op-profile-storage">
                <div className="op-profile-storage-heading">
                  <div className="op-profile-storage-title">
                    <HardDrive size={17} />
                    <strong>Storage usage</strong>
                  </div>

                  <span className="op-profile-storage-percentage">
                    {storage.usagePercentage.toFixed(1)}% used
                  </span>
                </div>

                <div className="op-profile-storage-numbers">
                  <div>
                    <strong>{formatBytes(storage.usedBytes)}</strong>
                    <span> used</span>
                  </div>

                  <div>
                    <strong>{formatBytes(storage.limitBytes)}</strong>
                    <span> total</span>
                  </div>
                </div>

                <div
                  className="op-profile-storage-track"
                  role="progressbar"
                  aria-valuenow={Math.round(storage.usagePercentage)}
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-label="Storage usage"
                >
                  <div
                    className={`op-profile-storage-fill ${
                      storage.usagePercentage >= 90
                        ? "op-storage-warning"
                        : ""
                    }`}
                    style={{
                      width: `${storage.usagePercentage}%`,
                    }}
                  />
                </div>

                <div className="op-profile-storage-footer">
                  <span>
                    {formatBytes(storage.remainingBytes)} available
                  </span>

                  <span>
                    {capitalize(storage.plan)} storage
                  </span>
                </div>
              </div>

              {/* Subscription details */}

              <div className="op-profile-billing-details">
                <div className="op-profile-billing-item">
                  <div className="op-profile-billing-icon">
                    <CreditCard size={17} />
                  </div>

                  <div>
                    <span>Billing interval</span>
                    <strong>
                      {subscription.billingInterval
                        ? capitalize(subscription.billingInterval)
                        : "Not applicable"}
                    </strong>
                  </div>
                </div>

                <div className="op-profile-billing-item">
                  <div className="op-profile-billing-icon">
                    <CalendarDays size={17} />
                  </div>

                  <div>
                    <span>
                      {subscription.cancelAtCycleEnd
                        ? "Access until"
                        : "Current period ends"}
                    </span>
                    <strong>
                      {formatDate(subscription.currentPeriodEnd)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Scheduled switch information */}

              {subscription.hasScheduledSwitch && (
                <div className="op-profile-scheduled-switch">
                  <div className="op-profile-scheduled-switch-icon">
                    <Clock3 size={19} />
                  </div>

                  <div>
                    <strong>Plan switch scheduled</strong>
                    <p>
                      Your plan is scheduled to switch to{" "}
                      <strong>
                        {capitalize(subscription.scheduledSwitch.plan)}
                      </strong>{" "}
                      ({capitalize(
                        subscription.scheduledSwitch.billingInterval
                      )})
                      {subscription.scheduledSwitch.effectiveAt
                        ? ` on ${formatDate(
                            subscription.scheduledSwitch.effectiveAt
                          )}`
                        : subscription.currentPeriodEnd
                        ? ` on ${formatDate(
                            subscription.currentPeriodEnd
                          )}`
                        : ""}
                      .
                    </p>
                  </div>
                </div>
              )}

              {subscription.cancelAtCycleEnd &&
                !subscription.hasScheduledSwitch && (
                  <div className="op-profile-scheduled-switch">
                    <div className="op-profile-scheduled-switch-icon">
                      <Clock3 size={19} />
                    </div>

                    <div>
                      <strong>Cancellation scheduled</strong>
                      <p>
                        Your current subscription remains active until
                        the end of its billing period.
                      </p>
                    </div>
                  </div>
                )}

              {/* Manage plan */}

              <div className="op-profile-plan-action">
                <div>
                  <span>NEED MORE SPACE?</span>
                  <p>
                    Explore plans and manage your subscription.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openDashboard}
                >
                  Manage plan
                  <ArrowUpRight size={16} />
                </button>
              </div>
            </section>

            {/* Workspace feature panel */}

            <div className="op-profile-workspace-panel">
              <div className="op-profile-workspace-panel-art">
                <div className="op-profile-workspace-panel-ring" />
                <FolderOpen size={25} />
              </div>

              <div className="op-profile-workspace-panel-content">
                <span className="op-profile-overline">
                  THE NEXT CHAPTER
                </span>
                <h3>
                  There's more
                  <br />
                  <em>to make.</em>
                </h3>
                <p>
                  Head back to your workspaces and keep your ideas moving.
                </p>
              </div>

              <button
                type="button"
                className="op-profile-workspace-link"
                onClick={() => navigate("/workspace-user")}
                aria-label="View your workspaces"
              >
                <span>Explore workspaces</span>
                <ArrowUpRight size={17} />
              </button>
            </div>

            {/* Editorial note */}

            <div className="op-profile-note">
              <div className="op-profile-note-number">
                NOTE / 01
              </div>

              <div className="op-profile-note-content">
                <p>
                  <strong>
                    Good work starts with a little clarity.
                  </strong>
                  <br />
                  Keep your profile details current and your creative
                  space organized.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowProfileForm(true)}
                aria-label="Update profile information"
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </section>
        </div>

        <footer className="op-profile-page-footer">
          <span>OPTIPIXEL — PERSONAL SPACE</span>
          <span>MAKE SOMETHING MEANINGFUL.</span>
        </footer>
      </div>

      {/* Edit profile modal */}

      {showProfileForm && (
        <div className="op-profile-modal">
          <button
            type="button"
            className="op-profile-modal-backdrop"
            onClick={closeProfileForm}
            aria-label="Close edit profile modal"
          />

          <div
            className="op-profile-modal-container"
            role="dialog"
            aria-modal="true"
            aria-label="Edit profile"
          >
            <ProfileForm onClose={closeProfileForm} />
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
