
import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";

import "./Invitations.css";

import FolderSharedOutlinedIcon from "@mui/icons-material/FolderSharedOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const Invitations = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const invitationId = searchParams.get("invitationId");
  const token = searchParams.get("token");

  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [completedAction, setCompletedAction] = useState("");

  const selectedInvitation = useMemo(() => {
    if (!invitationId) return null;

    return invitations.find(
      (invitation) => String(invitation._id) === String(invitationId)
    );
  }, [invitations, invitationId]);

  useEffect(() => {
    let active = true;

    const fetchInvitations = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await axios.get(
          `${API_URL}/sharing/invitations`,
          { withCredentials: true }
        );

        if (!active) return;

        const result = response.data?.data;
        setInvitations(Array.isArray(result) ? result : []);
      } catch (err) {
        if (!active) return;

        const status = err.response?.status;

        if (status === 401 || status === 403) {
          setError(
            "Please log in with the OptiPixel account that received this invitation."
          );
        } else {
          setError(
            err.response?.data?.message ||
              "Unable to load your invitations. Please try again."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchInvitations();

    return () => {
      active = false;
    };
  }, []);

  const handleInvitationResponse = async (action) => {
    if (!invitationId || !token) {
      setError(
        "This invitation link is incomplete. Please open the original invitation email and use its link."
      );
      return;
    }

    if (processing) return;

    setProcessing(action);
    setError("");
    setSuccess("");

    try {
      const response = await axios.post(
        `${API_URL}/sharing/invitations/${invitationId}/${action}`,
        { token },
        { withCredentials: true }
      );

      setCompletedAction(action);

      setSuccess(
        response.data?.message ||
          (action === "accept"
            ? "You have successfully joined the workspace."
            : "The workspace invitation has been declined.")
      );

      setInvitations((previous) =>
        previous.filter(
          (invitation) => String(invitation._id) !== String(invitationId)
        )
      );
    } catch (err) {
      const status = err.response?.status;

      if (status === 401 || status === 403) {
        setError(
          "Please sign in using the OptiPixel account that received this invitation."
        );
      } else {
        setError(
          err.response?.data?.message ||
            "Unable to process this invitation. The link may have expired or already been used."
        );
      }
    } finally {
      setProcessing("");
    }
  };

  const getWorkspaceName = (invitation) =>
    invitation?.workspace?.name ||
    invitation?.workspaceName ||
    "Shared workspace";

  const getOwnerName = (invitation) => {
    const owner = invitation?.owner;

    if (typeof owner === "string") return "Workspace owner";

    return (
      owner?.name ||
      owner?.username ||
      owner?.email ||
      "Workspace owner"
    );
  };

  const formatDate = (date) => {
    if (!date) return "Not available";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const roleLabel = (role) =>
    role === "editor" ? "Editor" : "Viewer";

  const roleDescription = (role) =>
    role === "editor"
      ? "Can upload images and manage workspace content."
      : "Can view workspace images and shared content.";

  const hasValidLink = Boolean(invitationId && token);
  const isCompleted = Boolean(completedAction);
  const isAccepted = completedAction === "accept";

  const workspaceName = selectedInvitation
    ? getWorkspaceName(selectedInvitation)
    : "your shared workspace";

  return (
    <div className="invitation-page">
      <header className="invitation-topbar">
        <Link to="/" className="invitation-brand" aria-label="OptiPixel home">
          <span className="invitation-brand-mark">O</span>
          <span>OptiPixel</span>
        </Link>

        <Link to="/" className="invitation-back-link">
          <ArrowBackRoundedIcon />
          <span>Back to dashboard</span>
        </Link>
      </header>

      <main className="invitation-main">
        <section
          className={`invitation-card ${
            isCompleted ? "invitation-card-completed" : ""
          }`}
        >
          {isCompleted ? (
            <div
              className={`invitation-completion-icon ${
                isAccepted ? "accepted" : "declined"
              }`}
            >
              {isAccepted ? (
                <CheckCircleOutlineRoundedIcon />
              ) : (
                <CancelOutlinedIcon />
              )}
            </div>
          ) : (
            <div className="invitation-icon-wrap">
              <FolderSharedOutlinedIcon />
            </div>
          )}

          <span className="invitation-eyebrow">
            {isCompleted
              ? isAccepted
                ? "COLLABORATION CONFIRMED"
                : "INVITATION UPDATE"
              : "WORKSPACE COLLABORATION"}
          </span>

          <h1>
            {isCompleted
              ? isAccepted
                ? "You're officially in."
                : "Invitation declined."
              : "A space to create, together."}
          </h1>

          <p className="invitation-description">
            {isCompleted
              ? success
              : "You've been invited to collaborate on an OptiPixel workspace. Review your access details before joining the team."}
          </p>

          {loading && (
            <div className="invitation-loading" role="status">
              <span className="invitation-spinner" />
              <p>Preparing your invitation...</p>
            </div>
          )}

          {!loading && !isCompleted && hasValidLink && (
            <>
              <div className="invitation-details">
                <div className="invitation-details-top">
                  <div className="invitation-workspace-icon">
                    <FolderSharedOutlinedIcon />
                  </div>

                  <div className="invitation-workspace-info">
                    <span className="invitation-detail-label">
                      YOU'RE INVITED TO
                    </span>

                    <h2>
                      {selectedInvitation
                        ? getWorkspaceName(selectedInvitation)
                        : "Workspace invitation"}
                    </h2>

                    <p>
                      {selectedInvitation
                        ? `Invited by ${getOwnerName(selectedInvitation)}`
                        : "Your invitation link is ready to be verified."}
                    </p>
                  </div>

                  {selectedInvitation && (
                    <span
                      className={`invitation-role ${
                        selectedInvitation.role === "editor"
                          ? "editor"
                          : "viewer"
                      }`}
                    >
                      {roleLabel(selectedInvitation.role)}
                    </span>
                  )}
                </div>

                {selectedInvitation && (
                  <div className="invitation-meta">
                    <div className="invitation-meta-item">
                      <span className="invitation-meta-icon">
                        <VerifiedUserOutlinedIcon />
                      </span>
                      <div>
                        <span>YOUR PERMISSIONS</span>
                        <strong>
                          {roleDescription(selectedInvitation.role)}
                        </strong>
                      </div>
                    </div>

                    <div className="invitation-meta-item">
                      <span className="invitation-meta-icon">
                        <CalendarMonthRoundedIcon />
                      </span>
                      <div>
                        <span>INVITATION EXPIRES</span>
                        <strong>
                          {formatDate(selectedInvitation.expiresAt)}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="invitation-actions">
                <button
                  type="button"
                  className="invitation-accept-btn"
                  onClick={() => handleInvitationResponse("accept")}
                  disabled={Boolean(processing)}
                >
                  {processing === "accept" ? (
                    <>
                      <span className="button-spinner" />
                      Joining workspace...
                    </>
                  ) : (
                    <>
                      <CheckCircleOutlineRoundedIcon />
                      Accept invitation
                      <ArrowForwardRoundedIcon className="invitation-button-arrow" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="invitation-reject-btn"
                  onClick={() => handleInvitationResponse("reject")}
                  disabled={Boolean(processing)}
                >
                  {processing === "reject" ? (
                    <>
                      <span className="button-spinner button-spinner-muted" />
                      Declining...
                    </>
                  ) : (
                    <>
                      <CancelOutlinedIcon />
                      Decline invitation
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {!loading && !isCompleted && !hasValidLink && (
            <div className="invitation-empty">
              <div className="invitation-empty-icon">
                <MailOutlineRoundedIcon />
              </div>
              <span className="invitation-detail-label">
                INVITATION LINK REQUIRED
              </span>
              <h2>No invitation link found</h2>
              <p>
                Open the invitation email sent to your registered email
                address and click the invitation link to continue.
              </p>
              <Link to="/" className="invitation-empty-link">
                Return to OptiPixel
                <ArrowForwardRoundedIcon />
              </Link>
            </div>
          )}

          {error && (
            <div className="invitation-alert error" role="alert">
              <CancelOutlinedIcon />
              <span>{error}</span>
            </div>
          )}

          {success && isCompleted && (
            <div
              className={`invitation-alert ${
                isAccepted ? "success" : "declined-alert"
              }`}
              role="status"
            >
              {isAccepted ? (
                <CheckCircleOutlineRoundedIcon />
              ) : (
                <CancelOutlinedIcon />
              )}
              <span>{success}</span>
            </div>
          )}

          {isCompleted && isAccepted && (
            <div className="invitation-joined-summary">
              <div className="invitation-joined-icon">
                <GroupsRoundedIcon />
              </div>
              <div>
                <span>WORKSPACE ACCESS GRANTED</span>
                <strong>
                  {selectedInvitation
                    ? getWorkspaceName(selectedInvitation)
                    : "You are now a workspace member"}
                </strong>
                <p>
                  You can now access the workspace using your OptiPixel
                  dashboard.
                </p>
              </div>
            </div>
          )}

          {isCompleted && (
            <button
              type="button"
              className="invitation-accept-btn invitation-dashboard-btn"
              onClick={() => navigate("/")}
            >
              {isAccepted ? "Open dashboard" : "Back to dashboard"}
              <ArrowForwardRoundedIcon />
            </button>
          )}

          <div className="invitation-security-note">
            <SecurityOutlinedIcon />
            <p>
              Invitations are private and can only be accepted by the
              intended OptiPixel account.
            </p>
          </div>
        </section>

        {!loading && invitations.length > 0 && !isCompleted && (
          <section className="invitation-other-list">
            <div className="invitation-other-heading">
              <div>
                <span className="invitation-detail-label">
                  YOUR ACTIVITY
                </span>
                <h3>Other pending invitations</h3>
              </div>
              <span className="invitation-count">
                {invitations.length}
              </span>
            </div>

            {invitations.map((invitation) => (
              <div
                className="invitation-list-item"
                key={invitation._id}
              >
                <div className="invitation-list-icon">
                  <FolderSharedOutlinedIcon />
                </div>

                <div className="invitation-list-info">
                  <strong>{getWorkspaceName(invitation)}</strong>
                  <span>{roleLabel(invitation.role)} access</span>
                </div>

                {String(invitation._id) === String(invitationId) ? (
                  <span className="invitation-current-label">
                    Current
                  </span>
                ) : (
                  <span className="invitation-email-label">
                    Open from email
                  </span>
                )}
              </div>
            ))}
          </section>
        )}
      </main>

      <footer className="invitation-footer">
        <span>© {new Date().getFullYear()} OptiPixel</span>
        <span>Workspace collaboration, made simple.</span>
      </footer>
    </div>
  );
};

export default Invitations;
