
import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import "./Workspace.css";

import PopupForm from "./PopupForm";
import DropdownWorkspace from "./DropdownWorkspace";

import MoreVertIcon from "@mui/icons-material/MoreVert";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import CollectionsOutlinedIcon from "@mui/icons-material/CollectionsOutlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowOutwardRoundedIcon from "@mui/icons-material/ArrowOutwardRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import WorkspacesOutlinedIcon from "@mui/icons-material/WorkspacesOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const WorkspaceUser = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [workspaceDetails, setWorkspaceDetails] = useState([]);

  const [showModel, setShowModel] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(null);
  const [error, setError] = useState("");

  // =========================================
  // NORMALIZE WORKSPACE DATA
  // =========================================

  const normalizeWorkspace = (workspace) => ({
    ...workspace,
    isLocked: Boolean(workspace.isLocked),
    imageCount: Math.max(0, Number(workspace.imageCount) || 0),
    memberCount: Math.max(0, Number(workspace.memberCount) || 0),
    pendingInvitationCount: Math.max(
      0,
      Number(workspace.pendingInvitationCount) || 0
    ),
  });

  // =========================================
  // FETCH WORKSPACES
  // =========================================

  const fetchWorkspaces = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setError("");

      const response = await axios.get(
        `${API_URL}/pic/workspace`,
        { withCredentials: true }
      );

      const workspaces = response.data?.data;

      setWorkspaceDetails(
        Array.isArray(workspaces)
          ? workspaces.map(normalizeWorkspace)
          : []
      );
    } catch (err) {
      console.error("Failed to fetch workspaces:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load your workspaces. Please try again."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  // =========================================
  // DROPDOWN
  // =========================================

  const closeDropdown = () => {
    setShowDropdown(false);
    setSelectedWorkspaceId(null);
  };

  const handleDropdownClick = (workspaceId) => {
    if (showDropdown && selectedWorkspaceId === workspaceId) {
      closeDropdown();
      return;
    }

    setSelectedWorkspaceId(workspaceId);
    setShowDropdown(true);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!showDropdown) return;

      const target = event.target;

      const clickedInsideProtectionModal = target.closest(
        ".workspace-protection-modal"
      );

      const clickedInsideEditModal = target.closest(
        ".dropdown-edit-modal"
      );

      const clickedInsideWorkspaceActions = target.closest(
        ".workspace-card-actions"
      );

      if (
        clickedInsideProtectionModal ||
        clickedInsideEditModal ||
        clickedInsideWorkspaceActions
      ) {
        return;
      }

      closeDropdown();
    };

    const handleEscape = (event) => {
      if (
        event.target.closest?.(".workspace-protection-modal") ||
        event.target.closest?.(".dropdown-edit-modal")
      ) {
        return;
      }

      if (event.key === "Escape") {
        closeDropdown();
        setShowModel(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showDropdown]);

  // =========================================
  // UPDATE WORKSPACE NAME
  // =========================================

  const updateWorkspaceName = (oldName, newName) => {
    setWorkspaceDetails((previous) =>
      previous.map((workspace) =>
        workspace.name === oldName
          ? { ...workspace, name: newName }
          : workspace
      )
    );

    closeDropdown();
  };

  // =========================================
  // UPDATE WORKSPACE PROTECTION
  // =========================================

  const handleWorkspaceProtectionChange = useCallback(
    (workspaceName, locked) => {
      setWorkspaceDetails((previous) =>
        previous.map((workspace) =>
          workspace.name === workspaceName
            ? {
                ...workspace,
                isLocked: Boolean(locked),
              }
            : workspace
        )
      );
    },
    []
  );

  // =========================================
  // CREATE WORKSPACE
  // =========================================

  const addNewWorkspace = (name) => {
    const trimmedName = name?.trim();

    if (!trimmedName) return;

    setWorkspaceDetails((previous) => {
      const alreadyExists = previous.some(
        (workspace) => workspace.name === trimmedName
      );

      if (alreadyExists) return previous;

      return [
        ...previous,
        {
          name: trimmedName,
          isLocked: false,
          imageCount: 0,
          memberCount: 0,
          pendingInvitationCount: 0,
        },
      ];
    });

    setShowModel(false);

    // Refresh from backend to obtain the actual workspace ID.
    fetchWorkspaces(true);
  };

  // =========================================
  // DELETE WORKSPACE
  // =========================================

  const removeWorkspace = (name) => {
    setWorkspaceDetails((previous) =>
      previous.filter((workspace) => workspace.name !== name)
    );

    closeDropdown();
  };

  // =========================================
  // MODALS
  // =========================================

  const openCreateModal = () => {
    closeDropdown();
    setShowModel(true);
  };

  const closeCreateModal = () => {
    setShowModel(false);
  };

  // =========================================
  // STATISTICS
  // =========================================

  const totalImages = workspaceDetails.reduce(
    (total, workspace) =>
      total + (Number(workspace.imageCount) || 0),
    0
  );

  const lockedWorkspaceCount = workspaceDetails.filter(
    (workspace) => workspace.isLocked
  ).length;

  const totalMembers = workspaceDetails.reduce(
    (total, workspace) =>
      total + (Number(workspace.memberCount) || 0),
    0
  );

  const totalPendingInvitations = workspaceDetails.reduce(
    (total, workspace) =>
      total + (Number(workspace.pendingInvitationCount) || 0),
    0
  );

  // =========================================
  // WORKSPACE CARD
  // =========================================

  const renderWorkspaceCard = (workspace, index) => {
    const workspaceName = workspace.name;

    const imageCount = Number(workspace.imageCount) || 0;
    const memberCount = Number(workspace.memberCount) || 0;
    const pendingInvitationCount =
      Number(workspace.pendingInvitationCount) || 0;

    const isLocked = Boolean(workspace.isLocked);

    const isDropdownOpen =
      showDropdown && selectedWorkspaceId === workspaceName;

    const cardNumber = String(index + 1).padStart(2, "0");

    return (
      <article
        key={workspace._id || workspaceName}
        className={`workspace-box workspace-card workspace-card-${index % 3} ${
          isLocked ? "workspace-card-locked" : ""
        }`}
        style={{ "--workspace-index": index }}
      >
        <div className="workspace-card-top">
          <span className="workspace-card-number">
            PROJECT / {cardNumber}
          </span>

          <div className="workspace-card-actions">
            <button
              type="button"
              className="workspace-menu-button"
              onClick={() => handleDropdownClick(workspaceName)}
              aria-label={`Options for ${workspaceName}`}
              aria-expanded={isDropdownOpen}
              title="Workspace options"
            >
              <MoreVertIcon />
            </button>

            {isDropdownOpen && (
              <DropdownWorkspace
                workspaceDetails={workspace}
                updateWorkspaceName={updateWorkspaceName}
                removeWorkspace={removeWorkspace}
                onWorkspaceProtectionChange={
                  handleWorkspaceProtectionChange
                }
              />
            )}
          </div>
        </div>

        <Link
          to={`/workspace-user/${encodeURIComponent(workspaceName)}`}
          className="workspace-card-link"
        >
          <div className="workspace-card-visual">
            <div className="workspace-card-visual-ring" />

            <div className="workspace-card-visual-inner">
              <FolderOpenOutlinedIcon />
            </div>

            <span className="workspace-card-visual-index">
              {cardNumber}
            </span>

            <span
              className={`workspace-lock-indicator ${
                isLocked ? "is-locked" : "is-unlocked"
              }`}
              title={
                isLocked
                  ? "Password protected workspace"
                  : "Workspace is not password protected"
              }
              aria-label={
                isLocked
                  ? "Password protected"
                  : "Not password protected"
              }
            >
              {isLocked ? (
                <LockOutlinedIcon />
              ) : (
                <LockOpenOutlinedIcon />
              )}
            </span>
          </div>

          <div className="workspace-card-content">
            <div>
              <div className="workspace-card-kicker-row">
                <span className="workspace-card-kicker">
                  CREATIVE COLLECTION
                </span>

                {isLocked && (
                  <span className="workspace-protected-label">
                    <LockOutlinedIcon />
                    PROTECTED
                  </span>
                )}
              </div>

              <h2 title={workspaceName}>{workspaceName}</h2>

              <p className="workspace-card-description">
                A space for your ideas, images and visual direction.
              </p>
            </div>

            <div className="workspace-card-footer">
              <div className="workspace-image-count">
                <CollectionsOutlinedIcon />

                <span>
                  {imageCount} {imageCount === 1 ? "Image" : "Images"}
                </span>
              </div>

              <span className="workspace-open-icon">
                <ArrowOutwardRoundedIcon />
              </span>
            </div>

            <div className="workspace-collaboration-meta">
              <div className="workspace-collaboration-item">
                <GroupsOutlinedIcon />

                <span>
                  {memberCount}{" "}
                  {memberCount === 1 ? "Member" : "Members"}
                </span>
              </div>

              {pendingInvitationCount > 0 && (
                <div className="workspace-pending-item">
                  <MailOutlineRoundedIcon />

                  <span>
                    {pendingInvitationCount} Pending{" "}
                    {pendingInvitationCount === 1
                      ? "Invitation"
                      : "Invitations"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </Link>
      </article>
    );
  };

  // =========================================
  // LOADING SKELETONS
  // =========================================

  const renderSkeletons = () =>
    Array.from({ length: 4 }).map((_, index) => (
      <div
        key={index}
        className="workspace-box workspace-card workspace-card-skeleton"
      >
        <div className="workspace-skeleton-top">
          <div className="workspace-skeleton-label" />
          <div className="workspace-skeleton-menu" />
        </div>

        <div className="workspace-skeleton-visual" />
        <div className="workspace-skeleton-title" />
        <div className="workspace-skeleton-description" />
        <div className="workspace-skeleton-footer" />
      </div>
    ));

  // =========================================
  // RENDER
  // =========================================

  return (
    <div className="workspace-page">
      <div className="workspace-container">
        <header className="workspace-page-header">
          <div className="workspace-page-heading">
            <div className="workspace-page-eyebrow">
              <WorkspacesOutlinedIcon />

              <span>THE CREATIVE LIBRARY</span>

              <span className="workspace-eyebrow-line" />

              <span className="workspace-eyebrow-edition">
                VOL. 01
              </span>
            </div>

            <h1>
              Spaces for
              <br />
              <em>what's next.</em>
            </h1>

            <p>
              Every good idea deserves its own space.
              <br className="workspace-desktop-break" />
              Keep your visual world organized and moving.
            </p>
          </div>

          <div className="workspace-header-actions">
            <button
              type="button"
              className="workspace-refresh-button"
              onClick={() => fetchWorkspaces(true)}
              disabled={isRefreshing || isLoading}
              aria-label="Refresh workspaces"
            >
              <RefreshRoundedIcon
                className={isRefreshing ? "workspace-refreshing" : ""}
              />

              <span>Refresh</span>
            </button>

            <button
              type="button"
              className="workspace-create-button"
              onClick={openCreateModal}
            >
              <AddRoundedIcon />

              <span>New workspace</span>

              <ArrowOutwardRoundedIcon className="workspace-create-arrow" />
            </button>
          </div>
        </header>

        <section className="workspace-intro-strip">
          <div className="workspace-intro-copy">
            <AutoAwesomeOutlinedIcon />
            <span>MAKE SOMETHING WORTH KEEPING.</span>
          </div>

          <div className="workspace-intro-stats">
            <div>
              <span className="workspace-stat-number">
                {isLoading
                  ? "—"
                  : String(workspaceDetails.length).padStart(2, "0")}
              </span>

              <span className="workspace-stat-label">SPACES</span>
            </div>

            <span className="workspace-stat-divider" />

            <div>
              <span className="workspace-stat-number">
                {isLoading
                  ? "—"
                  : String(totalImages).padStart(2, "0")}
              </span>

              <span className="workspace-stat-label">IMAGES</span>
            </div>

            <span className="workspace-stat-divider" />

            <div>
              <span className="workspace-stat-number">
                {isLoading
                  ? "—"
                  : String(lockedWorkspaceCount).padStart(2, "0")}
              </span>

              <span className="workspace-stat-label">PROTECTED</span>
            </div>
          </div>
        </section>

        <section className="workspace-overview">
          <div className="workspace-overview-heading">
            <div>
              <span className="workspace-section-eyebrow">
                YOUR COLLECTIONS / 01
              </span>

              <h2>
                All workspaces<span>.</span>
              </h2>
            </div>

            <p>
              {isLoading
                ? "Gathering your creative spaces..."
                : `${workspaceDetails.length} ${
                    workspaceDetails.length === 1 ? "space" : "spaces"
                  } in your library`}
            </p>
          </div>

          {error && !isLoading && (
            <div className="workspace-error" role="alert">
              <p>{error}</p>

              <button
                type="button"
                onClick={() => fetchWorkspaces()}
              >
                <RefreshRoundedIcon />
                Try again
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="workspace-grid">
              {renderSkeletons()}
            </div>
          ) : !error && workspaceDetails.length === 0 ? (
            <div className="workspace-empty-state">
              <div className="workspace-empty-art">
                <div className="workspace-empty-art-circle" />
                <FolderOpenOutlinedIcon />
              </div>

              <span className="workspace-section-eyebrow">
                A BLANK CANVAS
              </span>

              <h3>Nothing here. Yet.</h3>

              <p>
                Start with a new workspace. Give your next idea a place
                to grow, collect and take shape.
              </p>

              <button
                type="button"
                onClick={openCreateModal}
                className="workspace-empty-action"
              >
                <AddRoundedIcon />
                Create your first workspace
              </button>
            </div>
          ) : (
            !error && (
              <div className="workspace-grid">
                {workspaceDetails.map(renderWorkspaceCard)}

                <button
                  type="button"
                  className="workspace-box workspace-create-card"
                  onClick={openCreateModal}
                >
                  <div className="workspace-create-card-top">
                    <span>AN OPEN INVITATION</span>
                    <span>+</span>
                  </div>

                  <div className="workspace-create-card-content">
                    <span className="workspace-create-icon">
                      <AddRoundedIcon />
                    </span>

                    <h3>
                      Make room
                      <br />
                      <em>for something new.</em>
                    </h3>

                    <p>
                      Start another collection and give your next idea
                      somewhere to live.
                    </p>
                  </div>

                  <div className="workspace-create-card-footer">
                    <span>Create a workspace</span>
                    <ArrowOutwardRoundedIcon />
                  </div>
                </button>
              </div>
            )
          )}
        </section>

        <footer className="workspace-page-footer">
          <span>OPTIPIXEL / CREATIVE WORKSPACE</span>
          <span>COLLECT. CREATE. REPEAT.</span>
        </footer>
      </div>

      {showModel && (
        <div
          className="popup-modal"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateModal();
            }
          }}
        >
          <div className="popup-form-container">
            <PopupForm
              onClose={closeCreateModal}
              addNewWorkspace={addNewWorkspace}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkspaceUser;
