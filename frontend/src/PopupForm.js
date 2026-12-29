
import React, { useState } from "react";
import "./Workspace/Workspace.css";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import CloseButton from "react-bootstrap/CloseButton";

const PopupForm = ({ onClose, addNewWorkspace }) => {
  const [workspaceName, setWorkspaceName] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedName = workspaceName.trim();

    if (!trimmedName) {
      setError("Please enter a workspace name.");
      return;
    }

    if (trimmedName.length > 50) {
      setError("Workspace name cannot exceed 50 characters.");
      return;
    }

    if (typeof addNewWorkspace !== "function") {
      setError("Workspace creation is currently unavailable.");
      return;
    }

    addNewWorkspace(trimmedName);
  };

  return (
    <div
      className="modal show"
      style={{ display: "block", position: "initial" }}
    >
      <Modal.Dialog>
        <Modal.Header>
          <Modal.Title>
            <h4>Workspace Name</h4>
          </Modal.Title>

          <button
            type="button"
            onClick={onClose}
            className="Button-form"
            aria-label="Close"
          >
            <CloseButton />
          </button>
        </Modal.Header>

        <Modal.Body>
          <form onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Enter Workspace Name"
              className="pop-placeholder"
              value={workspaceName}
              onChange={(event) => {
                setWorkspaceName(event.target.value);
                setError("");
              }}
              maxLength={50}
              autoFocus
            />

            {error && (
              <p role="alert" className="workspace-form-error">
                {error}
              </p>
            )}
          </form>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>

          <Button
            variant="primary"
            type="button"
            onClick={handleSubmit}
            disabled={!workspaceName.trim()}
          >
            Save changes
          </Button>
        </Modal.Footer>
      </Modal.Dialog>
    </div>
  );
};

export default PopupForm;
