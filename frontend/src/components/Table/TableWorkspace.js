
import React, { useState } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import moment from "moment";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import axios from "axios";
import { useParams } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";

import "react-toastify/dist/ReactToastify.css";

// ---------------------------------------------
// API CONFIGURATION
// ---------------------------------------------

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

export default function TableWorkspace({ workspace, removeImage }) {
  const { WSname } = useParams();

  const [deletingImage, setDeletingImage] = useState(null);

  const rows = Array.isArray(workspace?.images)
    ? workspace.images
    : [];

  // ---------------------------------------------
  // IMAGE URL
  // ---------------------------------------------

  const getImageUrl = (imageName) => {
    return `${API_URL}/load/${encodeURIComponent(imageName)}`;
  };

  // ---------------------------------------------
  // DELETE IMAGE
  // ---------------------------------------------

  const handleDelete = async (row) => {
    const imageName = row?.name;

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
        removeImage(imageName);
        toast.success("Image deleted successfully.");
      } else {
        toast.error(
          response.data?.message || "Unable to delete image."
        );
      }
    } catch (error) {
      console.error("Image deletion failed:", error);

      if (error.response?.status === 401) {
        toast.error("Your session expired. Please login again.");
      } else {
        toast.error(
          error.response?.data?.message ||
            "Something went wrong. Try again."
        );
      }
    } finally {
      setDeletingImage(null);
    }
  };

  // ---------------------------------------------
  // DATE FORMATTING
  // ---------------------------------------------

  const formatDate = (date) => {
    if (!date || !moment(date).isValid()) {
      return "Date unavailable";
    }

    return moment(date).format("DD MMM YYYY");
  };

  // ---------------------------------------------
  // RENDER
  // ---------------------------------------------

  return (
    <div className="workspace-images-table">
      <TableContainer
        component={Paper}
        elevation={0}
        className="workspace-images-container"
      >
        <Table
          stickyHeader
          aria-label="Workspace uploaded images"
          className="workspace-images-mui-table"
        >
          <TableHead>
            <TableRow>
              <TableCell className="workspace-table-action-heading">
                ACTION
              </TableCell>

              <TableCell className="workspace-table-heading">
                IMAGE
              </TableCell>

              <TableCell className="workspace-table-heading workspace-size-column">
                FILE SIZE
              </TableCell>

              <TableCell className="workspace-table-heading workspace-date-column">
                UPLOADED DATE
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.length > 0 ? (
              rows.map((row, index) => {
                const imageName =
                  row?.name || `Image ${index + 1}`;

                const isDeleting =
                  deletingImage === imageName;

                return (
                  <TableRow
                    key={`${imageName}-${index}`}
                    className="workspace-image-row"
                  >
                    <TableCell className="workspace-table-action-cell">
                      <button
                        type="button"
                        className="workspace-delete-button"
                        onClick={() => handleDelete(row)}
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
                    </TableCell>

                    <TableCell className="workspace-image-name-cell">
                      <div className="workspace-image-info">
                        <span className="workspace-file-icon">
                          <InsertDriveFileOutlinedIcon />
                        </span>

                        <a
                          href={getImageUrl(imageName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="workspace-image-link"
                          title={`Open ${imageName}`}
                        >
                          {imageName}
                        </a>
                      </div>
                    </TableCell>

                    <TableCell className="workspace-table-data workspace-size-column">
                      {row?.size !== undefined &&
                      row?.size !== null
                        ? `${row.size} MB`
                        : "—"}
                    </TableCell>

                    <TableCell className="workspace-table-data workspace-date-column">
                      <span className="workspace-date-value">
                        {formatDate(row?.uploadedAt)}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="workspace-empty-cell"
                >
                  <div className="workspace-empty-state">
                    <span className="workspace-empty-icon">
                      <InsertDriveFileOutlinedIcon />
                    </span>

                    <p>No images uploaded yet</p>

                    <span>
                      Images uploaded to this workspace will appear here.
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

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
