
import React, { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import { UserContext } from "../../context/UserContext";
import ProfileForm from "./ProfileForm";

import "./Profile.css";

import {
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  Camera,
  ChevronRight,
  CircleUserRound,
  FolderOpen,
  Image,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const Profile = () => {
  const { user, setUser } = useContext(UserContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showProfileForm, setShowProfileForm] = useState(false);

  useEffect(() => {
    let active = true;

    const fetchUser = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await axios.get("http://localhost:4000/user", {
          withCredentials: true,
        });

        if (active) {
          setUser(response.data?.data || null);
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

    fetchUser();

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

  const workspaceCount = Number(user?.WScount) || 0;
  const imageCount = Number(user?.img_count) || 0;

  const closeProfileForm = () => setShowProfileForm(false);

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
            <span className="op-profile-heading-index">01 / ACCOUNT</span>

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

          <div className="op-profile-heading-decoration" aria-hidden="true">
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
                <span className="op-profile-cover-number">OP—001</span>
              </div>

              <div className="op-profile-cover-art" aria-hidden="true">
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
                <span className="op-profile-overline">THE BASICS</span>
                <h3>Your information</h3>
              </div>
              <span className="op-profile-section-count">01—03</span>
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
                <span className="op-profile-overline">YOUR ACTIVITY / 2026</span>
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

              <div className="op-profile-overview-mark" aria-hidden="true">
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
                  <span className="op-profile-stat-index">01 / PROJECTS</span>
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

                <span className="op-profile-stat-title">Workspaces</span>
                <span className="op-profile-stat-caption">
                  Your organized projects
                </span>

                <div className="op-profile-stat-bottom-line" />
              </button>

              <div className="op-profile-stat-card op-profile-image-stat">
                <div className="op-profile-stat-top">
                  <span className="op-profile-stat-index">02 / LIBRARY</span>
                  <span className="op-profile-stat-tag">COLLECTED</span>
                </div>

                <div className="op-profile-stat-icon">
                  <Image size={21} />
                </div>

                <div className="op-profile-stat-number">
                  {imageCount.toLocaleString()}
                  <span>+</span>
                </div>

                <span className="op-profile-stat-title">Images stored</span>
                <span className="op-profile-stat-caption">
                  Across your workspaces
                </span>

                <div className="op-profile-stat-bottom-line" />
              </div>
            </div>

            {/* Workspace feature panel */}
            <div className="op-profile-workspace-panel">
              <div className="op-profile-workspace-panel-art">
                <div className="op-profile-workspace-panel-ring" />
                <FolderOpen size={25} />
              </div>

              <div className="op-profile-workspace-panel-content">
                <span className="op-profile-overline">THE NEXT CHAPTER</span>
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
              <div className="op-profile-note-number">NOTE / 01</div>

              <div className="op-profile-note-content">
                <p>
                  <strong>Good work starts with a little clarity.</strong>
                  <br />
                  Keep your profile details current and your creative space
                  organized.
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
