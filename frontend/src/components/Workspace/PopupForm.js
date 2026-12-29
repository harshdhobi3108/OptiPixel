
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";

import "./Workspace.css";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const PopupForm = ({ onClose, addNewWorkspace }) => {
  const [workspaceName, setWorkspaceName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleCreateWorkspace = async (event) => {
    event.preventDefault();

    const trimmedName = workspaceName.trim();

    if (!trimmedName) {
      setError("Please enter a workspace name.");
      inputRef.current?.focus();
      return;
    }

    if (isCreating) return;

    try {
      setIsCreating(true);
      setError("");

      const response = await axios.post(
        `${API_URL}/pic/addWS`,
        { name: trimmedName },
        { withCredentials: true }
      );

      if (response.data.message === "Workspace Added!") {
        addNewWorkspace(trimmedName);
        onClose();
      } else {
        setError(
          response.data.message ||
            "This workspace name may already exist."
        );
      }
    } catch (err) {
      console.error("Workspace creation failed:", err);

      setError(
        err.response?.data?.message ||
          "Unable to create workspace. Please try again."
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div
      className="create-workspace-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workspace-title"
    >
      <div className="create-workspace-header">
        <div className="create-workspace-heading">
          <span className="create-workspace-eyebrow">
            OPTIPIXEL / NEW COLLECTION
          </span>

          <div className="create-workspace-title-row">
            <div className="create-workspace-heading-icon">
              <FolderOpenOutlinedIcon />
            </div>

            <h2 id="create-workspace-title">
              A space of<br />
              <em>your own.</em>
            </h2>
          </div>

          <p>
            Start a new collection. Give your next idea a place to take shape.
          </p>
        </div>

        <button
          type="button"
          className="create-workspace-close"
          onClick={onClose}
          disabled={isCreating}
          aria-label="Close dialog"
        >
          <CloseRoundedIcon />
        </button>
      </div>

      <form onSubmit={handleCreateWorkspace}>
        <div className="create-workspace-body">
          <label htmlFor="workspace-name" className="create-workspace-label">
            GIVE YOUR WORKSPACE A NAME
          </label>

          <input
            ref={inputRef}
            id="workspace-name"
            type="text"
            className="create-workspace-input"
            placeholder="e.g. Brand identity, Photography..."
            value={workspaceName}
            onChange={(event) => {
              setWorkspaceName(event.target.value);
              setError("");
            }}
            maxLength={60}
            disabled={isCreating}
            autoComplete="off"
          />

          <div className="create-workspace-input-meta">
            <p className="create-workspace-hint">
              Make it memorable. You can always rename it later.
            </p>
            <span>{workspaceName.length}/60</span>
          </div>

          {error && (
            <div className="create-workspace-error" role="alert">
              {error}
            </div>
          )}
        </div>

        <div className="create-workspace-footer">
          <button
            type="button"
            className="create-workspace-cancel"
            onClick={onClose}
            disabled={isCreating}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="create-workspace-submit"
            disabled={!workspaceName.trim() || isCreating}
          >
            {isCreating ? (
              <>
                <span className="create-workspace-spinner" />
                Creating...
              </>
            ) : (
              <>
                Create workspace
                <ArrowForwardRoundedIcon />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PopupForm;
