
import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import moment from "moment";
import { toast, ToastContainer } from "react-toastify";

import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import SecurityRoundedIcon from "@mui/icons-material/SecurityRounded";

import "react-toastify/dist/ReactToastify.css";
import "./WorkspaceDetails.css";
import "./Workspace.css";

import UploadImage from "./UploadImage";

// ---------------------------------------------
// API CONFIGURATION
// ---------------------------------------------

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

// ---------------------------------------------
// IMAGE HELPERS
// ---------------------------------------------

const getImageName = (image, index = 0) => {
  if (typeof image === "string") return image;

  return (
    image?.name ||
    image?.filename ||
    image?.imageName ||
    `Image ${index + 1}`
  );
};

const formatDate = (date) => {
  if (!date || !moment(date).isValid()) {
    return "Date unavailable";
  }

  return moment(date).format("DD MMM YYYY");
};

const formatFileSize = (size) => {
  if (size === undefined || size === null || size === "") {
    return "Size unavailable";
  }

  const numericSize = Number(size);

  if (!Number.isFinite(numericSize)) {
    return String(size);
  }

  return `${numericSize} MB`;
};

// ---------------------------------------------
// COMPONENT
// ---------------------------------------------

const WorkspaceDetails = () => {
  const { WSname } = useParams();

  const [workspace, setWorkspace] = useState(null);
  const [images, setImages] = useState([]);

  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [deletingImage, setDeletingImage] = useState(null);
  const [unavailableImages, setUnavailableImages] = useState([]);

  // Workspace protection
  const [isLocked, setIsLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  // ---------------------------------------------
  // FETCH WORKSPACE
  // ---------------------------------------------

  const fetchWorkspace = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const response = await axios.get(
        `${API_URL}/pic/workspace/${encodeURIComponent(WSname)}`,
        {
          withCredentials: true,
        }
      );

      const workspaceData = response.data?.data;

      if (!workspaceData) {
        setWorkspace(null);
        setImages([]);
        setIsLocked(false);
        return;
      }

      setWorkspace(workspaceData);

      setImages(
        Array.isArray(workspaceData.images)
          ? workspaceData.images
          : []
      );

      setIsLocked(false);
      setPassword("");
      setUnlockError("");
      setUnavailableImages([]);
    } catch (err) {
      console.error("Error fetching workspace:", err);

      setWorkspace(null);
      setImages([]);

      if (err.response?.status === 423) {
        setIsLocked(true);
        setError("");
        setPassword("");
        setShowForm(false);
        return;
      }

      setIsLocked(false);

      setError(
        err.response?.data?.message ||
          "Unable to load this workspace. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, [WSname]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

  // ---------------------------------------------
  // CHECK ACCESS AFTER IMAGE REQUEST FAILURE
  // ---------------------------------------------

  const verifyWorkspaceAccess = useCallback(async () => {
    try {
      await axios.get(
        `${API_URL}/pic/workspace/${encodeURIComponent(WSname)}`,
        {
          withCredentials: true,
        }
      );
    } catch (err) {
      if (err.response?.status === 423) {
        setIsLocked(true);
        setWorkspace(null);
        setImages([]);
        setPassword("");
        setUnlockError("");
        setShowForm(false);

        toast.info(
          "Your workspace session expired. Please unlock it again."
        );
      }
    }
  }, [WSname]);

  // ---------------------------------------------
  // UNLOCK WORKSPACE
  // ---------------------------------------------

  const handleUnlock = async (event) => {
    event.preventDefault();

    if (isUnlocking) return;

    if (!password) {
      setUnlockError("Please enter your workspace password.");
      return;
    }

    try {
      setIsUnlocking(true);
      setUnlockError("");

      await axios.post(
        `${API_URL}/pic/workspace/${encodeURIComponent(
          WSname
        )}/unlock`,
        {
          password,
        },
        {
          withCredentials: true,
        }
      );

      setPassword("");
      setShowPassword(false);
      setIsLocked(false);

      toast.success("Workspace unlocked successfully.");

      await fetchWorkspace();
    } catch (err) {
      console.error("Workspace unlock failed:", err);

      const status = err.response?.status;
      const message = err.response?.data?.message;

      if (status === 401) {
        setUnlockError("Incorrect password. Please try again.");
      } else if (status === 429) {
        setUnlockError(
          message ||
            "Too many incorrect attempts. Please try again later."
        );
      } else if (status === 404) {
        setUnlockError("This workspace could not be found.");
      } else if (status === 423) {
        setUnlockError(
          message ||
            "Workspace access is currently restricted. Please try again later."
        );
      } else {
        setUnlockError(
          message || "Unable to unlock workspace. Please try again."
        );
      }
    } finally {
      setIsUnlocking(false);
    }
  };

  // ---------------------------------------------
  // UPLOAD MODAL
  // ---------------------------------------------

  const handleClose = () => {
    setShowForm(false);
  };

  const handleAddImage = (newImage) => {
    if (!newImage) return;

    setImages((previousImages) => [
      ...previousImages,
      newImage,
    ]);

    const newImageName = getImageName(newImage, images.length);

    setUnavailableImages((previous) =>
      previous.filter((name) => name !== newImageName)
    );

    toast.success("Image uploaded successfully.");
  };

  // ---------------------------------------------
  // IMAGE URL
  // ---------------------------------------------

  const getImageUrl = (imageName) => {
    return `${API_URL}/load/${encodeURIComponent(imageName)}`;
  };

  // ---------------------------------------------
  // IMAGE PREVIEW ERROR
  // ---------------------------------------------

  const handleImageError = (imageName) => {
    setUnavailableImages((previous) =>
      previous.includes(imageName)
        ? previous
        : [...previous, imageName]
    );

    // Check whether the workspace unlock session has expired.
    verifyWorkspaceAccess();
  };

  // ---------------------------------------------
  // DELETE IMAGE
  // ---------------------------------------------

  const handleDeleteImage = async (image) => {
    const imageName = getImageName(image);

    if (!imageName || deletingImage) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${imageName}"?`
    );

    if (!confirmed) return;

    try {
      setDeletingImage(imageName);

      const response = await axios.delete(
        `${API_URL}/pic/delPic/${encodeURIComponent(
          WSname
        )}/${encodeURIComponent(imageName)}`,
        {
          withCredentials: true,
        }
      );

      if (response.data?.success === true) {
        setImages((previousImages) =>
          previousImages.filter(
            (item, index) =>
              getImageName(item, index) !== imageName
          )
        );

        setUnavailableImages((previous) =>
          previous.filter((name) => name !== imageName)
        );

        toast.success("Image deleted successfully.");
      } else {
        toast.error(
          response.data?.message || "Unable to delete image."
        );
      }
    } catch (err) {
      console.error("Image deletion failed:", err);

      const status = err.response?.status;

      if (status === 423) {
        setIsLocked(true);
        setWorkspace(null);
        setImages([]);
        setPassword("");
        setShowForm(false);

        toast.info(
          "Your workspace access has expired. Unlock it again."
        );
      } else if (status === 401) {
        toast.error("Your session expired. Please login again.");
      } else if (status === 403) {
        toast.error(
          "You are not authorized to delete this image."
        );
      } else {
        toast.error(
          err.response?.data?.message ||
            "Something went wrong. Try again."
        );
      }
    } finally {
      setDeletingImage(null);
    }
  };

  // ---------------------------------------------
  // WORKSPACE NAME
  // ---------------------------------------------

  const workspaceName =
    workspace?.name ||
    workspace?.WSname ||
    WSname ||
    "Workspace";

  // ---------------------------------------------
  // SHARED PAGE NAVIGATION
  // ---------------------------------------------

  const BackNavigation = () => (
    <div className="workspace-details-back-row">
      <Link
        to="/workspace-user"
        className="workspace-details-back"
      >
        <ArrowBackRoundedIcon />
        Back to Workspaces
      </Link>

      <span>OPTIPIXEL / WORKSPACE DETAILS</span>
    </div>
  );

  // ---------------------------------------------
  // LOADING STATE
  // ---------------------------------------------

  if (isLoading) {
    return (
      <div className="workspace-details-page">
        <div className="workspace-details-container">
          <div className="workspace-details-loading">
            <div className="workspace-details-summary-skeleton">
              <div className="workspace-details-skeleton skeleton-title" />
              <div className="workspace-details-skeleton skeleton-value" />
            </div>

            <div className="workspace-details-content">
              <div className="workspace-details-content-header">
                <div>
                  <div className="workspace-details-skeleton skeleton-heading" />
                </div>
              </div>

              <div className="workspace-gallery-grid workspace-gallery-loading-grid">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    className="workspace-gallery-skeleton-card"
                    key={index}
                  >
                    <div className="workspace-details-skeleton workspace-gallery-skeleton-image" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------
  // LOCKED WORKSPACE SCREEN
  // ---------------------------------------------

  if (isLocked) {
    return (
      <div className="workspace-details-page">
        <div className="workspace-details-container">
          <BackNavigation />

          <div className="workspace-details-lock-layout">
            <div className="workspace-details-lock-card">
              <div className="workspace-details-lock-icon">
                <LockRoundedIcon />
              </div>

              <span className="workspace-details-lock-eyebrow">
                PRIVATE WORKSPACE
              </span>

              <h2>This space is protected.</h2>

              <p>
                Enter your workspace password to access your
                private images and files.
              </p>

              <form onSubmit={handleUnlock}>
                <div className="workspace-details-lock-field">
                  <label htmlFor="workspace-unlock-password">
                    WORKSPACE PASSWORD
                  </label>

                  <div
                    className={`workspace-details-password-input ${
                      unlockError ? "has-error" : ""
                    }`}
                  >
                    <input
                      id="workspace-unlock-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setUnlockError("");
                      }}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      maxLength={128}
                      disabled={isUnlocking}
                      autoFocus
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((previous) => !previous)
                      }
                      aria-label={
                        showPassword
                          ? "Hide password"
                          : "Show password"
                      }
                    >
                      {showPassword ? (
                        <VisibilityOffRoundedIcon />
                      ) : (
                        <VisibilityRoundedIcon />
                      )}
                    </button>
                  </div>

                  {unlockError && (
                    <p className="workspace-details-unlock-error" role="alert">
                      {unlockError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="workspace-details-unlock-button"
                  disabled={isUnlocking || !password}
                >
                  {isUnlocking
                    ? "VERIFYING PASSWORD..."
                    : "UNLOCK WORKSPACE"}
                </button>
              </form>

              <div className="workspace-details-lock-security">
                <SecurityRoundedIcon />
                Your workspace access is private and secure.
              </div>
            </div>
          </div>
        </div>

        <ToastContainer
          position="bottom-right"
          autoClose={3000}
          hideProgressBar
          newestOnTop
          closeOnClick
          pauseOnHover
          theme="dark"
        />
      </div>
    );
  }

  // ---------------------------------------------
  // ERROR STATE
  // ---------------------------------------------

  if (error) {
    return (
      <div className="workspace-details-page">
        <div className="workspace-details-container">
          <BackNavigation />

          <div className="workspace-details-state">
            <div className="workspace-details-state-icon error-icon">
              !
            </div>

            <h2>Unable to load workspace</h2>

            <p>{error}</p>

            <button
              type="button"
              className="workspace-details-retry-button"
              onClick={fetchWorkspace}
            >
              <RefreshRoundedIcon />
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------
  // WORKSPACE NOT FOUND
  // ---------------------------------------------

  if (!workspace) {
    return (
      <div className="workspace-details-page">
        <div className="workspace-details-container">
          <BackNavigation />

          <div className="workspace-details-state">
            <div className="workspace-details-state-icon">
              <FolderOpenRoundedIcon />
            </div>

            <h2>Workspace not found</h2>

            <p>
              This workspace may have been deleted or is
              no longer available.
            </p>

            <Link
              to="/workspace-user"
              className="workspace-details-retry-button"
            >
              Back to Workspaces
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------
  // MAIN RENDER
  // ---------------------------------------------

  return (
    <div className="workspace-details-page">
      <div className="workspace-details-container">
        <BackNavigation />

        {/* PAGE HEADER */}

        <div className="workspace-details-header">
          <div>
            <div className="workspace-details-eyebrow">
              <span className="workspace-details-eyebrow-line" />
              YOUR CREATIVE SPACE
            </div>

            <h1 className="workspace-details-title">
              Workspace <em>Details</em>
            </h1>

            <p className="workspace-details-subtitle">
              Manage, preview and organize all images in your
              workspace.
            </p>
          </div>

          <button
            type="button"
            className="workspace-details-upload-button"
            onClick={() => setShowForm(true)}
          >
            <AddPhotoAlternateRoundedIcon />
            Upload Images
          </button>
        </div>

        {/* WORKSPACE SUMMARY */}

        <div className="workspace-details-summary">
          <div className="workspace-details-summary-main">
            <div className="workspace-details-folder-icon">
              <FolderOpenRoundedIcon />
            </div>

            <div className="workspace-details-summary-info">
              <span className="workspace-details-label">
                CURRENT WORKSPACE
              </span>

              <h2>{workspaceName.replace(/[-_]/g, " ")}</h2>

              <p>Your uploaded image collection</p>
            </div>
          </div>

          <div className="workspace-details-image-stat">
            <strong>{images.length}</strong>

            <span className="workspace-details-stat-caption">
              TOTAL IMAGES
            </span>
          </div>
        </div>

        {/* IMAGE COLLECTION */}

        <section className="workspace-details-content">
          <div className="workspace-details-content-header">
            <div>
              <span className="workspace-details-section-eyebrow">
                WORKSPACE LIBRARY
              </span>

              <h2>Image Collection</h2>

              <p>
                Browse and manage images stored in this workspace.
              </p>
            </div>

            <span className="workspace-details-count">
              {images.length}{" "}
              {images.length === 1 ? "IMAGE" : "IMAGES"}
            </span>
          </div>

          {/* EMPTY STATE */}

          {images.length === 0 ? (
            <div className="workspace-details-empty">
              <div className="workspace-details-empty-icon">
                <AddPhotoAlternateRoundedIcon />
              </div>

              <span className="workspace-details-empty-kicker">
                YOUR COLLECTION STARTS HERE
              </span>

              <h3>No images yet</h3>

              <p>
                Upload your first image to this workspace.
                Your images will appear here as a visual gallery.
              </p>

              <button
                type="button"
                className="workspace-details-upload-button"
                onClick={() => setShowForm(true)}
              >
                <AddPhotoAlternateRoundedIcon />
                Upload Your First Image
              </button>
            </div>
          ) : (
            <div className="workspace-gallery-grid">
              {images.map((image, index) => {
                const imageName = getImageName(image, index);
                const imageUrl = getImageUrl(imageName);

                const isUnavailable =
                  unavailableImages.includes(imageName);

                const isDeleting =
                  deletingImage === imageName;

                return (
                  <article
                    className="workspace-gallery-card"
                    key={`${imageName}-${index}`}
                  >
                    <div className="workspace-gallery-image-wrap">
                      <a
                        href={imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="workspace-gallery-image-link"
                        title={`Open ${imageName}`}
                      >
                        {isUnavailable ? (
                          <div className="workspace-gallery-fallback">
                            <InsertDriveFileOutlinedIcon />
                            <span>Preview unavailable</span>
                          </div>
                        ) : (
                          <img
                            src={imageUrl}
                            alt={imageName}
                            className="workspace-gallery-image"
                            loading="lazy"
                            crossOrigin="use-credentials"
                            onError={() =>
                              handleImageError(imageName)
                            }
                          />
                        )}
                      </a>

                      <div className="workspace-gallery-overlay">
                        <div className="workspace-gallery-image-info">
                          <span
                            className="workspace-gallery-image-name"
                            title={imageName}
                          >
                            {imageName}
                          </span>

                          <span className="workspace-gallery-image-date">
                            {formatDate(image?.uploadedAt)}
                          </span>
                        </div>

                        <a
                          href={imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="workspace-gallery-open"
                          title="Open image"
                          aria-label={`Open ${imageName}`}
                        >
                          <OpenInNewRoundedIcon />
                        </a>
                      </div>

                      <button
                        type="button"
                        className="workspace-gallery-delete"
                        onClick={() => handleDeleteImage(image)}
                        disabled={Boolean(deletingImage)}
                        aria-label={`Delete ${imageName}`}
                        title="Delete image"
                      >
                        {isDeleting ? (
                          <span className="workspace-delete-spinner" />
                        ) : (
                          <DeleteOutlineRoundedIcon />
                        )}
                      </button>
                    </div>

                    <div className="workspace-gallery-card-footer">
                      <span className="workspace-gallery-file-label">
                        IMAGE FILE
                      </span>

                      <span
                        className="workspace-gallery-file-name"
                        title={imageName}
                      >
                        {imageName}
                      </span>

                      <span className="workspace-gallery-file-date">
                        {formatDate(image?.uploadedAt)}
                        {" · "}
                        {formatFileSize(image?.size)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* UPLOAD MODAL */}

      {showForm && (
        <UploadImage
          onClose={handleClose}
          addImage={handleAddImage}
        />
      )}

      {/* TOAST NOTIFICATIONS */}

      <ToastContainer
        position="bottom-right"
        autoClose={3000}
        hideProgressBar
        newestOnTop
        closeOnClick
        pauseOnHover
        theme="dark"
      />
    </div>
  );
};

export default WorkspaceDetails;
