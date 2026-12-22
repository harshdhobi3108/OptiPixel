
import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";

import "./WorkspaceDetails.css";
import "./Workspace.css";

import TableWorkspace from "../Table/TableWorkspace";
import UploadImage from "./UploadImage";

const WorkspaceDetails = () => {
  const { WSname } = useParams();

  const [workspace, setWorkspace] = useState(null);
  const [images, setImages] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchWorkspace = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const response = await axios.get(
        `http://localhost:4000/pic/workspace/${encodeURIComponent(WSname)}`,
        {
          withCredentials: true,
        }
      );

      const workspaceData = response.data?.data;

      if (!workspaceData) {
        setWorkspace(null);
        setImages([]);
        return;
      }

      setWorkspace(workspaceData);
      setImages(
        Array.isArray(workspaceData.images) ? workspaceData.images : []
      );
    } catch (error) {
      console.error("Error fetching workspace:", error);

      setWorkspace(null);
      setImages([]);

      setError(
        error.response?.data?.message ||
          "Unable to load this workspace. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, [WSname]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

  const handleClose = () => {
    setShowForm(false);
  };

  const handleRemoveImage = (imageName) => {
    setImages((previousImages) =>
      previousImages.filter((image) => image.name !== imageName)
    );
  };

  const handleAddImage = (newImage) => {
    setImages((previousImages) => [...previousImages, newImage]);
  };

  const formatWorkspaceName = (name = "") => {
    return name.replace(/[-_]/g, " ");
  };

  return (
    <div className="workspace-details-page">
      <div className="workspace-details-container">
        {/* Page Header */}
        <div className="workspace-details-header">
          <div>
            <span className="workspace-details-eyebrow">
              WORKSPACE MANAGEMENT
            </span>

            <h1 className="workspace-details-title">
              Workspace Details
            </h1>

            <p className="workspace-details-subtitle">
              Manage and organize the images stored in your workspace.
            </p>
          </div>

          {!isLoading && workspace && (
            <button
              type="button"
              className="workspace-details-upload-button"
              onClick={() => setShowForm(true)}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Upload image
            </button>
          )}
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="workspace-details-loading">
            <div className="workspace-details-summary-skeleton">
              <div className="workspace-details-skeleton skeleton-title" />
              <div className="workspace-details-skeleton skeleton-value" />
              <div className="workspace-details-skeleton skeleton-value" />
            </div>

            <div className="workspace-details-table-skeleton">
              <div className="workspace-details-skeleton skeleton-heading" />

              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="workspace-details-skeleton skeleton-row"
                />
              ))}
            </div>
          </div>
        ) : error ? (
          /* Error State */
          <div className="workspace-details-state">
            <div className="workspace-details-state-icon error-icon">
              !
            </div>

            <h2>Something went wrong</h2>

            <p>{error}</p>

            <button
              type="button"
              className="workspace-details-retry-button"
              onClick={fetchWorkspace}
            >
              Try again
            </button>
          </div>
        ) : !workspace ? (
          /* Workspace Not Found */
          <div className="workspace-details-state">
            <div className="workspace-details-state-icon">
              <svg
                width="27"
                height="27"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" />
                <path d="M3 7.5 12 12l9-4.5M12 12v9" />
              </svg>
            </div>

            <h2>Workspace not found</h2>

            <p>
              This workspace may have been deleted or may no longer be
              available.
            </p>
          </div>
        ) : (
          <>
            {/* Workspace Summary */}
            <section className="workspace-details-summary">
              <div className="workspace-details-summary-main">
                <div className="workspace-details-folder-icon">
                  <svg
                    width="25"
                    height="25"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  </svg>
                </div>

                <div className="workspace-details-summary-info">
                  <span className="workspace-details-label">
                    CURRENT WORKSPACE
                  </span>

                  <h2>
                    {formatWorkspaceName(workspace.name || WSname)}
                  </h2>

                  <p>
                    Your workspace and its uploaded image collection.
                  </p>
                </div>
              </div>

              <div className="workspace-details-image-stat">
                <span className="workspace-details-label">
                  TOTAL IMAGES
                </span>

                <strong>{images.length}</strong>

                <span className="workspace-details-stat-caption">
                  Uploaded files
                </span>
              </div>
            </section>

            {/* Image Collection */}
            <section className="workspace-details-content">
              <div className="workspace-details-content-header">
                <div>
                  <h2>Image collection</h2>
                  <p>
                    All images uploaded to this workspace.
                  </p>
                </div>

                <span className="workspace-details-count">
                  {images.length} {images.length === 1 ? "image" : "images"}
                </span>
              </div>

              {images.length > 0 ? (
                <div className="workspace-details-table">
                  <TableWorkspace
                    workspace={{ ...workspace, images }}
                    removeImage={handleRemoveImage}
                  />
                </div>
              ) : (
                <div className="workspace-details-empty">
                  <div className="workspace-details-empty-icon">
                    <svg
                      width="32"
                      height="32"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="3" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L5 21" />
                    </svg>
                  </div>

                  <h3>No images uploaded yet</h3>

                  <p>
                    Start building your collection by uploading your first
                    image to this workspace.
                  </p>

                  <button
                    type="button"
                    className="workspace-details-upload-button"
                    onClick={() => setShowForm(true)}
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    Upload your first image
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Upload Modal */}
      {showForm && (
        <UploadImage
          onClose={handleClose}
          addImage={handleAddImage}
        />
      )}
    </div>
  );
};

export default WorkspaceDetails;
