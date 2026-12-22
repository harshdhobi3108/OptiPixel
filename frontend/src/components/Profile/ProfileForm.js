
import React, { useContext, useEffect, useState } from "react";
import axios from "axios";

import { UserContext } from "../../context/UserContext";
import "./ProfileForm.css";

import {
  X,
  UserRound,
  AtSign,
  Save,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

const ProfileForm = ({ onClose }) => {
  const { user, setUser } = useContext(UserContext);

  const [profile, setProfile] = useState({
    firstName: "",
    lastName: "",
    username: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setProfile({
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      username: user?.username || "",
    });
  }, [user]);

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const updatedProfile = {
      firstName: profile.firstName.trim(),
      lastName: profile.lastName.trim(),
      username: profile.username.trim(),
    };

    if (
      !updatedProfile.firstName ||
      !updatedProfile.lastName ||
      !updatedProfile.username
    ) {
      setError("Please complete all three fields.");
      return;
    }

    if (
      updatedProfile.firstName === (user?.firstName || "") &&
      updatedProfile.lastName === (user?.lastName || "") &&
      updatedProfile.username === (user?.username || "")
    ) {
      setError("You haven't made any changes.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await axios.patch(
        "http://localhost:4000/update",
        updatedProfile,
        {
          withCredentials: true,
        }
      );

      if (response.data?.success === false) {
        setError(
          response.data?.message || "This username is already in use."
        );
        return;
      }

      // Update context only after the server accepts the changes.
      setUser((previousUser) => ({
        ...previousUser,
        ...updatedProfile,
      }));

      setSuccess("Your profile has been updated.");

      onClose();
    } catch (err) {
      console.error("Profile update failed:", err);

      setError(
        err.response?.data?.message ||
          "Something went wrong while updating your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="op-edit-profile-modal">
      {/* Modal header */}
      <div className="op-edit-profile-header">
        <div className="op-edit-profile-heading">
          <div className="op-edit-profile-icon">
            <UserRound size={20} />
          </div>

          <div>
            <span className="op-edit-profile-eyebrow">
              PERSONAL SPACE / SETTINGS
            </span>
            <h2>
              Make it <em>yours.</em>
            </h2>
            <p>Update the details attached to your account.</p>
          </div>
        </div>

        <button
          type="button"
          className="op-edit-profile-close"
          onClick={onClose}
          disabled={saving}
          aria-label="Close edit profile"
        >
          <X size={18} />
        </button>
      </div>

      {/* Profile form */}
      <form className="op-edit-profile-form" onSubmit={handleSubmit}>
        <div className="op-edit-profile-section-label">
          <span>01</span>
          PERSONAL INFORMATION
        </div>

        <div className="op-edit-profile-fields">
          <div className="op-edit-profile-field">
            <label htmlFor="profile-firstName">First name</label>

            <div className="op-edit-profile-input-wrap">
              <UserRound size={16} />

              <input
                id="profile-firstName"
                type="text"
                name="firstName"
                placeholder="Enter your first name"
                value={profile.firstName}
                onChange={handleInputChange}
                maxLength={50}
                autoComplete="given-name"
                required
                disabled={saving}
              />
            </div>
          </div>

          <div className="op-edit-profile-field">
            <label htmlFor="profile-lastName">Last name</label>

            <div className="op-edit-profile-input-wrap">
              <UserRound size={16} />

              <input
                id="profile-lastName"
                type="text"
                name="lastName"
                placeholder="Enter your last name"
                value={profile.lastName}
                onChange={handleInputChange}
                maxLength={50}
                autoComplete="family-name"
                required
                disabled={saving}
              />
            </div>
          </div>

          <div className="op-edit-profile-field">
            <label htmlFor="profile-username">Username</label>

            <div className="op-edit-profile-input-wrap">
              <AtSign size={16} />

              <input
                id="profile-username"
                type="text"
                name="username"
                placeholder="Choose a username"
                value={profile.username}
                onChange={handleInputChange}
                maxLength={30}
                autoComplete="username"
                required
                disabled={saving}
              />
            </div>

            <span className="op-edit-profile-hint">
              This is how your OptiPixel account is identified.
            </span>
          </div>
        </div>

        {/* Server feedback */}
        {error && (
          <div
            className="op-edit-profile-feedback error"
            role="alert"
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            className="op-edit-profile-feedback success"
            role="status"
          >
            <ShieldCheck size={16} />
            <span>{success}</span>
          </div>
        )}

        {/* Modal footer */}
        <div className="op-edit-profile-footer">
          <div className="op-edit-profile-security">
            <ShieldCheck size={15} />
            <span>Your account details are private.</span>
          </div>

          <div className="op-edit-profile-actions">
            <button
              type="button"
              className="op-edit-profile-cancel"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="op-edit-profile-save"
              disabled={saving}
            >
              {saving ? (
                <>
                  <LoaderCircle size={16} className="op-edit-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Save changes
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default ProfileForm;
