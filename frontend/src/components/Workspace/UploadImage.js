import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";

import "./UploadImage.css";
import "react-toastify/dist/ReactToastify.css";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const UploadImage = ({ onClose, addImage }) => {
  const { WSname } = useParams();

  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [isUploading, setIsUploading] = useState(false);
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
      if (event.key === "Escape" && !isUploading) onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isUploading, onClose]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    setError("");
    setSelectedFile(null);

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Image size must be less than 10 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      setError("Please select an image before uploading.");
      return;
    }

    if (isUploading) return;

    const formData = new FormData();
    formData.append("image", selectedFile);
    formData.append("WSname", WSname);

    try {
      setIsUploading(true);
      setError("");

      const response = await axios.post(
        "http://localhost:4000/pic/addPic",
        formData,
        { withCredentials: true }
      );

      if (response.data.success === true) {
        const newImage = {
          name: selectedFile.name,
          size: (selectedFile.size / (1024 * 1024)).toFixed(2),
          uploadedAt: new Date().toISOString(),
        };

        addImage(newImage);
        toast.success("Image uploaded successfully!");
        onClose();
      } else {
        setError(response.data.message || "Unable to upload this image.");
      }
    } catch (uploadError) {
      console.error("Image upload failed:", uploadError);
      setError(
        uploadError.response?.data?.message ||
          "Something went wrong while uploading. Please try again."
      );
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

              <p>Choose an image to add to this creative workspace.</p>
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
              <label htmlFor="workspace-image" className="upload-image-label">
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
                    <img src={preview} alt="Selected file preview" />
                    <span className="upload-image-change">Change image</span>
                  </div>
                ) : (
                  <div className="upload-image-placeholder">
                    <div className="upload-image-icon">
                      <CloudUploadOutlinedIcon />
                    </div>
                    <strong>Drop your image into the story.</strong>
                    <span>Or click to browse files</span>
                    <small>PNG · JPG · JPEG · WEBP</small>
                  </div>
                )}
              </label>

              <input
                id="workspace-image"
                type="file"
                accept="image/*"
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
                    <strong>{selectedFile.name}</strong>
                    <span>
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  </div>

                  <button
                    type="button"
                    className="upload-image-remove"
                    onClick={() => setSelectedFile(null)}
                    disabled={isUploading}
                  >
                    Remove
                  </button>
                </div>
              )}

              <p className="upload-image-hint">
                Maximum file size: 10 MB.
              </p>

              {error && (
                <div className="upload-image-error" role="alert">
                  {error}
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