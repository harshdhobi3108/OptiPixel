
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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

  const workspaceName = workspaceDetails?.name;

  // Close edit modal with Escape key
  useEffect(() => {
    if (!showEdit) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowEdit(false);
      }
    };

    document.addEventListener("keydown", handleEscape);

    // Prevent background scrolling while modal is open
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [showEdit]);

  const handleDelete = async () => {
    if (!workspaceName || isDeleting) return;

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${workspaceName}" and all its images?`
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);

      const response = await axios.delete(
        `http://localhost:4000/pic/deleteWS/${encodeURIComponent(
          workspaceName
        )}`,
        {
          withCredentials: true,
        }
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

      if (statusCode === 502) {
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

  return (
    <>
      {/* Workspace Dropdown */}
      <ul className="workspace-list" aria-label="Workspace actions">
        <li>
          <button
            type="button"
            className="workspace-btn"
            onClick={handleEdit}
            disabled={isDeleting}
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
            className="workspace-btn workspace-delete-btn"
            onClick={handleDelete}
            disabled={isDeleting}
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

      {/* Edit Workspace Modal - Rendered outside workspace card */}
      {showEdit &&
        createPortal(
          <div
            className="popup-modal dropdown-edit-modal"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeEdit();
              }
            }}
          >
            <div
              className="popup-form-container dropdown-edit-container"
              role="dialog"
              aria-modal="true"
              aria-label="Edit workspace"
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
    </>
  );
};

export default DropdownWorkspace;
