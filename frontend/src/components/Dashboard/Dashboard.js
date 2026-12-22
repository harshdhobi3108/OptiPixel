import React, { useEffect, useState } from "react";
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

  if (Number.isNaN(date.getTime())) return "Recently uploaded";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const Dashboard = () => {
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState({
    username: "",
    noOfWS: 0,
    noOfImg: 0,
  });

  const [recentImages, setRecentImages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        setError("");

        const response = await axios.get(
          "http://localhost:4000/pic/dashboard",
          { withCredentials: true }
        );

        if (!isMounted) return;

        const data = response.data?.data || {};
        const images = Array.isArray(data.recent) ? data.recent : [];
        const dates = Array.isArray(data.uploadedAt)
          ? data.uploadedAt
          : [];

        setDashboardData({
          username: data.username || "",
          noOfWS: Number(data.noOfWS) || 0,
          noOfImg: Number(data.noOfImg) || 0,
        });

        setRecentImages(
          images
            .map((image, index) => ({
              name: getImageName(image),
              date: dates[index] || image?.uploadedAt || null,
            }))
            .filter((image) => image.name)
        );
      } catch (err) {
        console.error("Dashboard data fetch failed:", err);

        if (isMounted) {
          setError(
            err.response?.data?.message ||
              "We couldn't load your workspace. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchDashboardData();

    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const goToWorkspace = () => {
    navigate("/workspace-user");
  };

  const username = dashboardData.username.trim();
  const firstName = username ? username.split(" ")[0] : "there";

  const imageCount = dashboardData.noOfImg;
  const workspaceCount = dashboardData.noOfWS;

  return (
    <div className="dashboard-page">
      <div className="dashboard-topbar">
        <div className="dashboard-brand-context">
          <span className="dashboard-brand-mark">O</span>
          <span>OPTIPIXEL</span>
          <span className="dashboard-context-divider">/</span>
          <span className="dashboard-context-current">YOUR SPACE</span>
        </div>

        <button
          type="button"
          className="dashboard-icon-button"
          onClick={handleRefresh}
          disabled={isLoading}
          aria-label="Refresh dashboard"
          title="Refresh dashboard"
        >
          <RefreshIcon
            className={isLoading ? "dashboard-spinning" : ""}
          />
        </button>
      </div>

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

        <div className="dashboard-welcome-art" aria-hidden="true">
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

        <span className="dashboard-welcome-index" aria-hidden="true">
          01 — CREATIVE STUDIO
        </span>
      </section>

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

      {error && (
        <div className="dashboard-error" role="alert">
          <span>{error}</span>

          <button type="button" onClick={handleRefresh}>
            <RefreshIcon />
            Retry
          </button>
        </div>
      )}

      <section className="dashboard-gallery-section">
        <div className="dashboard-gallery-heading">
          <div>
            <span className="dashboard-gallery-kicker">
              A LITTLE OF WHAT YOU'VE MADE
            </span>

            <h2>
              Recently in your space<span>.</span>
            </h2>

            <p>Your latest uploads, all in one place.</p>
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

            <h3>Your gallery couldn't load.</h3>

            <p>Try refreshing to bring your uploads back.</p>

            <button type="button" onClick={handleRefresh}>
              Try again
              <ArrowForwardIcon />
            </button>
          </div>
        ) : recentImages.length > 0 ? (
          <div className="dashboard-gallery-grid">
            {recentImages.slice(0, 6).map((image, index) => (
              <a
                className={`dashboard-gallery-item gallery-item-${index + 1}`}
                href={`http://localhost:4000/load/${encodeURIComponent(image.name)}`}
                target="_blank"
                rel="noreferrer"
                key={`${image.name}-${index}`}
                title={`Open ${image.name}`}
              >
                <img
                  src={`http://localhost:4000/load/${encodeURIComponent(image.name)}`}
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

            <h3>Every great collection starts somewhere.</h3>

            <p>
              Your uploaded images will find their place here.
              Create a workspace and add your first image.
            </p>

            <button type="button" onClick={goToWorkspace}>
              <AddIcon />
              <span>Explore workspaces</span>
              <ArrowOutwardIcon />
            </button>
          </div>
        )}
      </section>

      <footer className="dashboard-footer">
        <span>OPTIPIXEL</span>
        <span className="dashboard-footer-dot">•</span>
        <span>YOUR SPACE. YOUR PERSPECTIVE.</span>
      </footer>
    </div>
  );
};

export default Dashboard;