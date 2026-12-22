import React, { useEffect, useState } from "react";
import axios from "axios";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import "./Workspace.css";

const EditWorkspace = ({
  onClose,
  workspaceDetails,
  updateWorkspaceName,
}) => {
  const originalName = workspaceDetails?.name || "";

  const [inputValue, setInputValue] = useState(originalName);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setInputValue(originalName);
  }, [originalName]);

  const trimmedName = inputValue.trim();

  const isSaveButtonDisabled =
    !trimmedName || trimmedName === originalName || isSaving;

  const handleWorkspace = async (event) => {
    event.preventDefault();

    if (isSaveButtonDisabled) return;

    setIsSaving(true);
    setErrorMessage("");

    try {
      const response = await axios.patch(
        "http://localhost:4000/pic/editWS",
        {
          name: originalName,
          newName: trimmedName,
        },
        { withCredentials: true }
      );

      if (response.data?.success === false) {
        setErrorMessage(
          response.data.message || "Workspace name already exists."
        );
        return;
      }

      updateWorkspaceName(originalName, trimmedName);
      onClose();
    } catch (error) {
      console.error("Workspace update failed:", error);
      setErrorMessage(
        error.response?.data?.message ||
          "Unable to update workspace. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      className="edit-workspace-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-workspace-title"
    >
      <header className="edit-workspace-header">
        <div className="edit-workspace-heading">
          <span className="edit-workspace-eyebrow">
            WORKSPACE SETTINGS / 02
          </span>

          <h2 id="edit-workspace-title" className="edit-workspace-title">
            Rename this space.
          </h2>

          <p className="edit-workspace-description">
            Give this workspace a name that feels right.
          </p>
        </div>

        <button
          type="button"
          className="edit-workspace-close"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Close dialog"
        >
          <CloseRoundedIcon />
        </button>
      </header>

      <form onSubmit={handleWorkspace}>
        <div className="edit-workspace-body">
          <label htmlFor="workspace-name" className="edit-workspace-label">
            Workspace name
          </label>

          <input
            id="workspace-name"
            type="text"
            placeholder="e.g. Brand Assets"
            className="edit-workspace-input"
            value={inputValue}
            onChange={(event) => {
              setInputValue(event.target.value);
              setErrorMessage("");
            }}
            maxLength={60}
            autoFocus
            disabled={isSaving}
          />

          <div className="edit-workspace-input-meta">
            <p className="edit-workspace-hint">
              Keep it short, clear and easy to recognise.
            </p>
            <span>{inputValue.length}/60</span>
          </div>

          {errorMessage && (
            <div className="edit-workspace-error" role="alert">
              {errorMessage}
            </div>
          )}
        </div>

        <footer className="edit-workspace-footer">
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
            disabled={isSaveButtonDisabled}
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
        </footer>
      </form>
    </section>
  );
};

export default EditWorkspace;