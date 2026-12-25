
import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";

import "./UploadImage.css";
import "react-toastify/dist/ReactToastify.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const UploadImage = ({ onClose, addImage }) => {
  const { WSname } = useParams();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return undefined;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isUploading) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isUploading, onClose]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    setError("");
    setSelectedFile(null);
    setUploadProgress(0);

    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Please select a JPG, JPEG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Image size must be 10 MB or less.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setError("This image file is empty. Please select another image.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  const handleRemoveFile = () => {
    if (isUploading) return;

    setSelectedFile(null);
    setError("");
    setUploadProgress(0);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getUploadErrorMessage = (uploadError) => {
    const statusCode = uploadError.response?.status;

    if (statusCode === 423) {
      return (
        uploadError.response?.data?.message ||
        "This workspace is locked. Unlock it before uploading images."
      );
    }

    if (uploadError.code === "ECONNABORTED") {
      return "Upload timed out. Please check your connection and try again.";
    }

    if (!uploadError.response) {
      return "Unable to connect to the server. Please check whether your backend is running.";
    }

    if (statusCode === 400) {
      return (
        uploadError.response?.data?.message ||
        "Invalid image or workspace information."
      );
    }

    if (statusCode === 401 || statusCode === 403) {
      return "Your session may have expired. Please log in again.";
    }

    if (statusCode === 413) {
      return "The image is too large. Please select a smaller image.";
    }

    if (statusCode === 429) {
      return (
        uploadError.response?.data?.message ||
        "Too many requests. Please wait a moment and try again."
      );
    }

    if (statusCode >= 500) {
      return (
        uploadError.response?.data?.message ||
        "Server or cloud storage error. Please try again later."
      );
    }

    return (
      uploadError.response?.data?.message ||
      uploadError.message ||
      "Something went wrong while uploading. Please try again."
    );
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      setError("Please select an image before uploading.");
      return;
    }

    if (!WSname) {
      setError(
        "Workspace information is missing. Please reopen this workspace."
      );
      return;
    }

    if (isUploading) return;

    const formData = new FormData();

    formData.append("image", selectedFile);
    formData.append("WSname", WSname);

    try {
      setIsUploading(true);
      setError("");
      setUploadProgress(0);

      const response = await axios.post(
        `${API_URL}/pic/addPic`,
        formData,
        {
          withCredentials: true,
          timeout: 120000,

          // Required by backend workspace authorization middleware.
          // This allows the backend to check workspace access
          // before Multer processes the uploaded file.
          headers: {
            "X-Workspace-Name": WSname,
          },

          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percentage = Math.round(
                (progressEvent.loaded * 100) / progressEvent.total
              );

              // Reserve 100% for confirmed backend success.
              setUploadProgress(Math.min(percentage, 99));
            }
          },
        }
      );

      if (response.data?.success !== true) {
        throw new Error(
          response.data?.message || "Unable to upload this image."
        );
      }

      const newImage = response.data?.data?.image;

      if (!newImage?.name) {
        throw new Error(
          "The server received the upload but did not return image details. Please refresh your workspace before trying again."
        );
      }

      setUploadProgress(100);

      if (typeof addImage === "function") {
        addImage(newImage);
      }

      toast.success("Image uploaded successfully!");

      onClose();
    } catch (uploadError) {
      console.error(
        "Image upload failed:",
        uploadError.response?.data || uploadError
      );

      const statusCode = uploadError.response?.status;

      if (statusCode === 423) {
        toast.error("Workspace locked. Unlock it before uploading.");
      }

      setError(getUploadErrorMessage(uploadError));
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <div className="upload-image-modal">
        <button
          type="button"
          className="upload-image-backdrop"
          onClick={isUploading ? undefined : onClose}
          disabled={isUploading}
          aria-label="Close upload dialog"
        />

        <div
          className="upload-image-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-image-title"
        >
          <header className="upload-image-header">
            <div>
              <span className="upload-image-eyebrow">
                ADD TO YOUR COLLECTION / 03
              </span>

              <h2 id="upload-image-title">Bring it in.</h2>

              <p>
                Choose an image to add to this creative workspace.
              </p>
            </div>

            <button
              type="button"
              className="upload-image-close"
              onClick={onClose}
              disabled={isUploading}
              aria-label="Close upload dialog"
            >
              <CloseRoundedIcon />
            </button>
          </header>

          <form onSubmit={handleUpload}>
            <div className="upload-image-body">
              <label
                htmlFor="workspace-image"
                className="upload-image-label"
              >
                SELECT YOUR IMAGE
              </label>

              <label
                htmlFor="workspace-image"
                className={`upload-image-dropzone ${
                  selectedFile ? "has-file" : ""
                }`}
              >
                {preview ? (
                  <div className="upload-image-preview">
                    <img
                      src={preview}
                      alt="Selected file preview"
                    />

                    <span className="upload-image-change">
                      Change image
                    </span>
                  </div>
                ) : (
                  <div className="upload-image-placeholder">
                    <div className="upload-image-icon">
                      <CloudUploadOutlinedIcon />
                    </div>

                    <strong>
                      Drop your image into the story.
                    </strong>

                    <span>Or click to browse files</span>

                    <small>PNG · JPG · JPEG · WEBP</small>
                  </div>
                )}
              </label>

              <input
                ref={fileInputRef}
                id="workspace-image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                disabled={isUploading}
                className="upload-image-input"
              />

              {selectedFile && (
                <div className="upload-image-file-info">
                  <div className="upload-image-file-mark">
                    <ImageOutlinedIcon />
                  </div>

                  <div className="upload-image-file-details">
                    <strong title={selectedFile.name}>
                      {selectedFile.name}
                    </strong>

                    <span>
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  </div>

                  <button
                    type="button"
                    className="upload-image-remove"
                    onClick={handleRemoveFile}
                    disabled={isUploading}
                  >
                    Remove
                  </button>
                </div>
              )}

              {isUploading && (
                <div
                  className="upload-progress-section"
                  aria-live="polite"
                >
                  <div className="upload-progress-heading">
                    <span>Uploading your image...</span>

                    <strong>{uploadProgress}%</strong>
                  </div>

                  <div
                    className="upload-progress-track"
                    role="progressbar"
                    aria-label="Image upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={uploadProgress}
                  >
                    <div
                      className="upload-progress-fill"
                      style={{
                        width: `${uploadProgress}%`,
                        height: "100%",
                        backgroundColor: "#D97757",
                        borderRadius: "inherit",
                        transition: "width 200ms ease",
                      }}
                    />
                  </div>

                  <small>
                    {uploadProgress >= 99
                      ? "Finishing upload and saving to cloud storage..."
                      : "Please keep this window open until the upload finishes."}
                  </small>
                </div>
              )}

              <p className="upload-image-hint">
                Maximum file size: 10 MB.
              </p>

              {error && (
                <div
                  className="upload-image-error"
                  role="alert"
                >
                  {error}

                  {error.toLowerCase().includes("workspace") && (
                    <span className="upload-image-lock-hint">
                      <LockOutlinedIcon />
                      Workspace access is protected.
                    </span>
                  )}
                </div>
              )}
            </div>

            <footer className="upload-image-footer">
              <button
                type="button"
                className="upload-image-cancel"
                onClick={onClose}
                disabled={isUploading}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="upload-image-submit"
                disabled={!selectedFile || isUploading}
              >
                {isUploading ? "Uploading..." : "Upload image"}

                {!isUploading && <CloudUploadOutlinedIcon />}
              </button>
            </footer>
          </form>
        </div>
      </div>

      <ToastContainer
        position="bottom-right"
        autoClose={3000}
        theme="dark"
      />
    </>
  );
};

export default UploadImage;
