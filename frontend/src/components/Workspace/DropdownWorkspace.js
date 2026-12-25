
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";

import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";

import EditWorkspace from "./EditWorkspace";
import "./Dropdown.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const DropdownWorkspace = ({
  workspaceDetails,
  updateWorkspaceName,
  removeWorkspace,
  onWorkspaceProtectionChange,
}) => {
  const [showEdit, setShowEdit] = useState(false);
  const [showProtection, setShowProtection] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingProtection, setIsSavingProtection] = useState(false);

  const [isLocked, setIsLocked] = useState(
    Boolean(workspaceDetails?.isLocked)
  );

  const [protectionMode, setProtectionMode] = useState("set");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const workspaceName = workspaceDetails?.name;

  const protectionEndpoint = `${API_URL}/pic/workspace/${encodeURIComponent(
    workspaceName || ""
  )}/protection`;

  useEffect(() => {
    setIsLocked(Boolean(workspaceDetails?.isLocked));
  }, [workspaceDetails?.isLocked]);

  const resetProtectionForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
    setShowPasswords(false);
  };

  // Modal keyboard and scroll handling.
  useEffect(() => {
    if (!showEdit && !showProtection) return;

    const previousOverflow = document.body.style.overflow;

    const handleEscape = (event) => {
      if (
        event.key === "Escape" &&
        !isSavingProtection
      ) {
        event.stopPropagation();

        if (showProtection) {
          setShowProtection(false);
          resetProtectionForm();
        } else {
          setShowEdit(false);
        }
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [showEdit, showProtection, isSavingProtection]);

  const handleDelete = async () => {
    if (!workspaceName || isDeleting) return;

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${workspaceName}" and all its images?`
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);

      const response = await axios.delete(
        `${API_URL}/pic/deleteWS/${encodeURIComponent(workspaceName)}`,
        { withCredentials: true }
      );

      if (
        response.data?.success === true ||
        response.data?.message === "WorskSpace deleted"
      ) {
        removeWorkspace(workspaceName);

        window.alert(
          "Workspace and its images have been deleted successfully."
        );
      } else {
        window.alert(
          response.data?.message || "Unable to delete workspace."
        );
      }
    } catch (error) {
      console.error("Workspace deletion failed:", error);

      const statusCode = error.response?.status;

      let errorMessage =
        error.response?.data?.message ||
        "Something went wrong while deleting the workspace.";

      if (statusCode === 423) {
        errorMessage =
          "This workspace is protected. Unlock it before deleting it.";
      } else if (statusCode === 502) {
        errorMessage =
          "Workspace images could not be deleted from storage. Your workspace has been kept. Please try again.";
      } else if (statusCode === 401 || statusCode === 403) {
        errorMessage =
          "You are not authorized to delete this workspace. Please log in again.";
      } else if (!error.response) {
        errorMessage =
          "Unable to connect to the server. Please check whether the backend is running.";
      }

      window.alert(errorMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEdit = () => {
    setShowEdit(true);
  };

  const closeEdit = () => {
    setShowEdit(false);
  };

  const openProtection = () => {
    setProtectionMode(isLocked ? "change" : "set");
    resetProtectionForm();
    setShowProtection(true);
  };

  const closeProtection = () => {
    if (isSavingProtection) return;

    setShowProtection(false);
    resetProtectionForm();
  };

  const validateProtectionForm = () => {
    setPasswordError("");

    if (!workspaceName) {
      setPasswordError("Workspace information is missing.");
      return false;
    }

    if (protectionMode !== "set" && !currentPassword) {
      setPasswordError("Please enter your current password.");
      return false;
    }

    if (protectionMode !== "remove") {
      if (!newPassword) {
        setPasswordError("Please enter a new password.");
        return false;
      }

      if (newPassword.length < 8 || newPassword.length > 128) {
        setPasswordError(
          "Password must contain between 8 and 128 characters."
        );
        return false;
      }

      if (newPassword !== confirmPassword) {
        setPasswordError("The passwords do not match.");
        return false;
      }
    }

    return true;
  };

  const handleSaveProtection = async (event) => {
    event.preventDefault();

    if (isSavingProtection || !validateProtectionForm()) return;

    try {
      setIsSavingProtection(true);
      setPasswordError("");

      if (protectionMode === "remove") {
        await axios.delete(protectionEndpoint, {
          withCredentials: true,
          data: { currentPassword },
        });

        setIsLocked(false);

        if (typeof onWorkspaceProtectionChange === "function") {
          onWorkspaceProtectionChange(workspaceName, false);
        }

        window.alert("Workspace password protection has been removed.");
      } else {
        const payload = { newPassword };

        if (protectionMode === "change") {
          payload.currentPassword = currentPassword;
        }

        await axios.post(protectionEndpoint, payload, {
          withCredentials: true,
        });

        setIsLocked(true);

        if (typeof onWorkspaceProtectionChange === "function") {
          onWorkspaceProtectionChange(workspaceName, true);
        }

        window.alert(
          protectionMode === "set"
            ? "Workspace password protection enabled successfully."
            : "Workspace password changed successfully."
        );
      }

      setShowProtection(false);
      resetProtectionForm();
    } catch (error) {
      console.error(
        "Workspace protection update failed:",
        error.response?.data || error
      );

      const statusCode = error.response?.status;

      let message =
        error.response?.data?.message ||
        "Unable to update workspace protection. Please try again.";

      if (statusCode === 423) {
        message =
          "This workspace is currently locked. Unlock it before changing its protection.";
      } else if (statusCode === 401 || statusCode === 403) {
        message =
          "Your session may have expired, or your current password is incorrect.";
      } else if (statusCode === 400 || statusCode === 429) {
        message =
          error.response?.data?.message ||
          "Please check your password and try again.";
      } else if (!error.response) {
        message =
          "Unable to connect to the server. Please check your connection.";
      }

      setPasswordError(message);
    } finally {
      setIsSavingProtection(false);
    }
  };

  const renderProtectionModal = () => {
    if (!showProtection) return null;

    const isRemoving = protectionMode === "remove";

    const title = isRemoving
      ? "Remove protection"
      : protectionMode === "change"
        ? "Change workspace password"
        : "Protect your workspace";

    const description = isRemoving
      ? "Verify your current password to remove workspace protection."
      : protectionMode === "change"
        ? "Verify your current password and choose a new one."
        : "Create a password to keep this workspace private.";

    return createPortal(
      <div
        className="popup-modal workspace-protection-modal"
        role="presentation"
        onMouseDown={(event) => {
          // Prevent the parent document outside-click handler.
          event.stopPropagation();

          if (
            event.target === event.currentTarget &&
            !isSavingProtection
          ) {
            closeProtection();
          }
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="popup-form-container workspace-protection-container"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-protection-title"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="workspace-protection-header">
            <div className="workspace-protection-icon">
              {isRemoving ? (
                <LockOpenOutlinedIcon />
              ) : (
                <LockOutlinedIcon />
              )}
            </div>

            <button
              type="button"
              className="workspace-protection-close"
              onClick={closeProtection}
              disabled={isSavingProtection}
              aria-label="Close protection dialog"
            >
              <CloseRoundedIcon />
            </button>

            <span className="workspace-protection-eyebrow">
              WORKSPACE SECURITY
            </span>

            <h2 id="workspace-protection-title">{title}</h2>

            <p>{description}</p>

            <span className="workspace-protection-workspace">
              {workspaceName}
            </span>
          </div>

          <form onSubmit={handleSaveProtection}>
            <div className="workspace-protection-body">
              {protectionMode !== "set" && (
                <div className="workspace-password-field">
                  <label htmlFor="workspace-current-password">
                    CURRENT PASSWORD
                  </label>

                  <input
                    id="workspace-current-password"
                    type={showPasswords ? "text" : "password"}
                    value={currentPassword}
                    onChange={(event) =>
                      setCurrentPassword(event.target.value)
                    }
                    placeholder="Enter current password"
                    autoComplete="current-password"
                    disabled={isSavingProtection}
                    required
                  />
                </div>
              )}

              {!isRemoving && (
                <>
                  <div className="workspace-password-field">
                    <label htmlFor="workspace-new-password">
                      {protectionMode === "change"
                        ? "NEW PASSWORD"
                        : "CREATE PASSWORD"}
                    </label>

                    <input
                      id="workspace-new-password"
                      type={showPasswords ? "text" : "password"}
                      value={newPassword}
                      onChange={(event) =>
                        setNewPassword(event.target.value)
                      }
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      disabled={isSavingProtection}
                      required
                    />
                  </div>

                  <div className="workspace-password-field">
                    <label htmlFor="workspace-confirm-password">
                      CONFIRM PASSWORD
                    </label>

                    <input
                      id="workspace-confirm-password"
                      type={showPasswords ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Enter password again"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      disabled={isSavingProtection}
                      required
                    />
                  </div>
                </>
              )}

              <button
                type="button"
                className="workspace-password-visibility"
                onClick={() => setShowPasswords((previous) => !previous)}
                disabled={isSavingProtection}
              >
                {showPasswords ? (
                  <VisibilityOffOutlinedIcon />
                ) : (
                  <VisibilityOutlinedIcon />
                )}

                {showPasswords ? "Hide passwords" : "Show passwords"}
              </button>

              {!isRemoving && (
                <p className="workspace-protection-hint">
                  Use 8–128 characters. Your password is securely hashed
                  before it is stored.
                </p>
              )}

              {passwordError && (
                <div className="workspace-protection-error" role="alert">
                  {passwordError}
                </div>
              )}
            </div>

            <div className="workspace-protection-footer">
              <button
                type="button"
                className="workspace-protection-cancel"
                onClick={closeProtection}
                disabled={isSavingProtection}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`workspace-protection-submit ${
                  isRemoving ? "is-removing" : ""
                }`}
                disabled={isSavingProtection}
              >
                {isSavingProtection
                  ? "Please wait..."
                  : isRemoving
                    ? "Remove protection"
                    : protectionMode === "change"
                      ? "Update password"
                      : "Enable protection"}
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <>
      <ul className="workspace-list" aria-label="Workspace actions">
        <li>
          <button
            type="button"
            className="workspace-btn"
            onClick={handleEdit}
            disabled={isDeleting || isSavingProtection}
          >
            <span className="workspace-action-icon">
              <EditRoundedIcon />
            </span>
            <span>Edit workspace</span>
          </button>
        </li>

        <li>
          <button
            type="button"
            className="workspace-btn workspace-protection-btn"
            onClick={openProtection}
            disabled={isDeleting || isSavingProtection}
          >
            <span className="workspace-action-icon">
              {isLocked ? (
                <LockOutlinedIcon />
              ) : (
                <LockOpenOutlinedIcon />
              )}
            </span>

            <span>
              {isLocked
                ? "Change / remove password"
                : "Set workspace password"}
            </span>
          </button>
        </li>

        <li>
          <button
            type="button"
            className="workspace-btn workspace-delete-btn"
            onClick={handleDelete}
            disabled={isDeleting || isSavingProtection}
          >
            <span className="workspace-action-icon">
              <DeleteOutlineRoundedIcon />
            </span>

            <span>
              {isDeleting ? "Deleting..." : "Delete workspace"}
            </span>
          </button>
        </li>
      </ul>

      {showEdit &&
        createPortal(
          <div
            className="popup-modal dropdown-edit-modal"
            role="presentation"
            onMouseDown={(event) => {
              event.stopPropagation();

              if (event.target === event.currentTarget) {
                closeEdit();
              }
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="popup-form-container dropdown-edit-container"
              role="dialog"
              aria-modal="true"
              aria-label="Edit workspace"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <EditWorkspace
                onClose={closeEdit}
                workspaceDetails={workspaceDetails}
                updateWorkspaceName={updateWorkspaceName}
              />
            </div>
          </div>,
          document.body
        )}

      {renderProtectionModal()}
    </>
  );
};

export default DropdownWorkspace;
