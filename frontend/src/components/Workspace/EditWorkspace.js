
import React, { useEffect, useState } from "react";
import axios from "axios";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DriveFileRenameOutlineRoundedIcon from "@mui/icons-material/DriveFileRenameOutlineRounded";

import "./EditWorkspace.css";

const EditWorkspace = ({
  onClose,
  workspaceDetails,
  updateWorkspaceName,
}) => {
  const originalName = workspaceDetails?.name || "";

  const [workspaceName, setWorkspaceName] = useState(originalName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setWorkspaceName(workspaceDetails?.name || "");
    setError("");
  }, [workspaceDetails]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isSaving) return;

    const trimmedName = workspaceName.trim();

    if (!trimmedName) {
      setError("Please enter a workspace name.");
      return;
    }

    if (trimmedName.length < 2) {
      setError("Workspace name must contain at least 2 characters.");
      return;
    }

    if (trimmedName === originalName) {
      setError("Please enter a different workspace name.");
      return;
    }

    try {
      setIsSaving(true);
      setError("");

      const response = await axios.patch(
        "http://localhost:4000/pic/editWS",
        {
          name: originalName,
          newName: trimmedName,
        },
        {
          withCredentials: true,
        }
      );

      if (response.data?.success === false) {
        setError(
          response.data?.message || "Unable to update workspace name."
        );
        return;
      }

      updateWorkspaceName(originalName, trimmedName);
      onClose();
    } catch (err) {
      console.error("Workspace update failed:", err);

      const statusCode = err.response?.status;

      let message =
        err.response?.data?.message ||
        "Something went wrong while updating the workspace.";

      if (statusCode === 401 || statusCode === 403) {
        message =
          "Your session may have expired. Please log in again.";
      } else if (statusCode === 409) {
        message = "A workspace with this name already exists.";
      } else if (!err.response) {
        message =
          "Unable to connect to the server. Please check whether the backend is running.";
      }

      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="edit-workspace">
      <div className="edit-workspace-header">
        <div className="edit-workspace-heading">
          <div className="edit-workspace-icon">
            <DriveFileRenameOutlineRoundedIcon />
          </div>

          <div>
            <span className="edit-workspace-eyebrow">
              WORKSPACE SETTINGS
            </span>

            <h2>Edit workspace</h2>

            <p>Update the name of your workspace.</p>
          </div>
        </div>

        <button
          type="button"
          className="edit-workspace-close"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Close edit workspace"
        >
          <CloseRoundedIcon />
        </button>
      </div>

      <form
        className="edit-workspace-form"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="edit-workspace-field">
          <label htmlFor="edit-workspace-name">
            Workspace name
          </label>

          <div className="edit-workspace-input-wrapper">
            <EditOutlinedIcon className="edit-workspace-input-icon" />

            <input
              id="edit-workspace-name"
              type="text"
              value={workspaceName}
              onChange={(event) => {
                setWorkspaceName(event.target.value);
                if (error) setError("");
              }}
              placeholder="Enter workspace name"
              maxLength={60}
              autoFocus
              disabled={isSaving}
            />
          </div>

          <div className="edit-workspace-helper">
            <span>Choose a clear name for easy identification.</span>
            <span>{workspaceName.length}/60</span>
          </div>
        </div>

        {error && (
          <div className="edit-workspace-error" role="alert">
            <span className="edit-workspace-error-dot" />
            {error}
          </div>
        )}

        <div className="edit-workspace-actions">
          <button
            type="button"
            className="edit-workspace-cancel"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="edit-workspace-save"
            disabled={isSaving || !workspaceName.trim()}
          >
            {isSaving ? (
              <>
                <span className="edit-workspace-spinner" />
                Saving...
              </>
            ) : (
              "Save changes"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditWorkspace;
