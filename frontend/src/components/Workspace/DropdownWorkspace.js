import React, { useState } from "react";
import axios from "axios";

import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

import EditWorkspace from "./EditWorkspace";
import "./Dropdown.css";

const DropdownWorkspace = ({
  workspaceDetails,
  updateWorkspaceName,
  removeWorkspace,
}) => {
  const [showEdit, setShowEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    const workspaceName = workspaceDetails?.name;
    if (!workspaceName || isDeleting) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${workspaceName}"?`
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);

      const response = await axios.get(
        `http://localhost:4000/pic/deleteWS/${encodeURIComponent(
          workspaceName
        )}`,
        { withCredentials: true }
      );

      if (
        response.data?.message === "WorskSpace deleted" ||
        response.data?.success === true
      ) {
        removeWorkspace(workspaceName);
        window.alert("Workspace deleted successfully.");
      } else {
        window.alert(
          response.data?.message || "Unable to delete workspace."
        );
      }
    } catch (error) {
      console.error("Workspace deletion failed:", error);
      window.alert(
        error.response?.data?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <ul className="workspace-list" aria-label="Workspace actions">
        <li>
          <button
            type="button"
            className="workspace-btn"
            onClick={() => setShowEdit(true)}
            disabled={isDeleting}
          >
            <span className="workspace-action-icon">
              <EditRoundedIcon />
            </span>
            Edit workspace
          </button>
        </li>

        <li>
          <button
            type="button"
            className="workspace-btn workspace-delete-btn"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            <span className="workspace-action-icon">
              <DeleteOutlineRoundedIcon />
            </span>
            {isDeleting ? "Deleting..." : "Delete workspace"}
          </button>
        </li>
      </ul>

      {showEdit && (
        <div
          className="popup-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowEdit(false);
          }}
        >
          <div className="popup-form-container">
            <EditWorkspace
              onClose={() => setShowEdit(false)}
              workspaceDetails={workspaceDetails}
              updateWorkspaceName={updateWorkspaceName}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default DropdownWorkspace;