import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  CloseRounded,
  PersonAddAlt1Rounded,
  DeleteOutlineRounded,
  AutorenewRounded,
  MailOutlineRounded,
  GroupsRounded,
  ShieldOutlined,
} from "@mui/icons-material";

import "./WorkspaceSharing.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

const getDisplayName = (person) =>
  person?.name ||
  person?.username ||
  person?.email ||
  "OptiPixel member";

function WorkspaceSharingModal({ workspaceDetails, onClose }) {
  const workspaceId = workspaceDetails?._id;
  const workspaceName = workspaceDetails?.name || "Workspace";

  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);

  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("viewer");

  const [loading, setLoading] = useState(true);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadMembers = useCallback(async () => {
    if (!workspaceId) {
      setError("Workspace information is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await axios.get(
        `${API_URL}/sharing/workspaces/${workspaceId}/members`,
        { withCredentials: true }
      );

      setMembers(response.data?.members || []);
      setInvitations(response.data?.invitations || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const handleInvite = async (event) => {
    event.preventDefault();
    clearMessages();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter an email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSendingInvite(true);

    try {
      await axios.post(
        `${API_URL}/sharing/workspaces/${workspaceId}/invitations`,
        {
          email: normalizedEmail,
          role: inviteRole,
        },
        { withCredentials: true }
      );

      setEmail("");
      setSuccess(`Invitation sent to ${normalizedEmail}.`);
      await loadMembers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRoleChange = async (memberId, role) => {
    clearMessages();
    setActionId(memberId);

    try {
      await axios.patch(
        `${API_URL}/sharing/workspaces/${workspaceId}/members/${memberId}`,
        { role },
        { withCredentials: true }
      );

      setSuccess("Member permissions updated.");
      await loadMembers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId("");
    }
  };

  const handleRemoveMember = async (member) => {
    const memberName = getDisplayName(member);

    if (
      !window.confirm(
        `Remove ${memberName} from "${workspaceName}"? They will lose access to this workspace.`
      )
    ) {
      return;
    }

    clearMessages();
    setActionId(member._id);

    try {
      await axios.delete(
        `${API_URL}/sharing/workspaces/${workspaceId}/members/${member._id}`,
        { withCredentials: true }
      );

      setSuccess(`${memberName} has been removed.`);
      await loadMembers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId("");
    }
  };

  const handleRevokeInvitation = async (invitation) => {
    if (
      !window.confirm(
        `Revoke the pending invitation sent to ${invitation.email}?`
      )
    ) {
      return;
    }

    clearMessages();
    setActionId(invitation._id);

    try {
      await axios.delete(
        `${API_URL}/sharing/workspaces/${workspaceId}/invitations/${invitation._id}`,
        { withCredentials: true }
      );

      setSuccess("Invitation revoked.");
      await loadMembers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId("");
    }
  };

  return (
    <div
      className="sharing-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="sharing-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sharing-title"
      >
        <header className="sharing-header">
          <div>
            <span className="sharing-eyebrow">WORKSPACE ACCESS</span>
            <h2 id="sharing-title">Share workspace</h2>
            <p>
              Manage who can access <strong>{workspaceName}</strong>.
            </p>
          </div>

          <button
            type="button"
            className="sharing-close"
            onClick={onClose}
            aria-label="Close sharing window"
          >
            <CloseRounded />
          </button>
        </header>

        <div className="sharing-content">
          {error && (
            <div className="sharing-message sharing-error">{error}</div>
          )}

          {success && (
            <div className="sharing-message sharing-success">{success}</div>
          )}

          <section className="sharing-section">
            <div className="sharing-section-heading">
              <div className="sharing-section-icon">
                <PersonAddAlt1Rounded />
              </div>

              <div>
                <h3>Invite a member</h3>
                <p>Invite an existing OptiPixel account by email.</p>
              </div>
            </div>

            <form className="sharing-invite-form" onSubmit={handleInvite}>
              <label htmlFor="sharing-email">Email address</label>

              <div className="sharing-email-input">
                <MailOutlineRounded />
                <input
                  id="sharing-email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={sendingInvite}
                  required
                />
              </div>

              <div className="sharing-invite-bottom">
                <div className="sharing-role-field">
                  <label htmlFor="sharing-invite-role">Permission</label>

                  <select
                    id="sharing-invite-role"
                    value={inviteRole}
                    onChange={(event) => setInviteRole(event.target.value)}
                    disabled={sendingInvite}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="sharing-primary-button"
                  disabled={sendingInvite}
                >
                  {sendingInvite ? (
                    <>
                      <AutorenewRounded className="sharing-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <PersonAddAlt1Rounded />
                      Send invitation
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="sharing-permission-note">
              <ShieldOutlined />
              <span>
                Editors can upload, edit and delete images. Viewers have
                read-only access.
              </span>
            </div>
          </section>

          <div className="sharing-divider" />

          <section className="sharing-section">
            <div className="sharing-list-heading">
              <div className="sharing-section-heading">
                <div className="sharing-section-icon">
                  <GroupsRounded />
                </div>

                <div>
                  <h3>Workspace members</h3>
                  <p>People who currently have access.</p>
                </div>
              </div>

              <span className="sharing-count">{members.length}</span>
            </div>

            {loading ? (
              <div className="sharing-loading">Loading members...</div>
            ) : members.length === 0 ? (
              <div className="sharing-empty">
                No members have been added yet.
              </div>
            ) : (
              <div className="sharing-member-list">
                {members.map((member) => {
                  const isOwner = member.role === "owner";

                  return (
                    <div className="sharing-member" key={member._id}>
                      <div className="sharing-avatar">
                        {getDisplayName(member).charAt(0).toUpperCase()}
                      </div>

                      <div className="sharing-member-info">
                        <strong>{getDisplayName(member)}</strong>
                        <span>{member.email || member.username || ""}</span>
                      </div>

                      {isOwner ? (
                        <span className="sharing-owner-label">Owner</span>
                      ) : (
                        <div className="sharing-member-actions">
                          <select
                            aria-label={`Role for ${getDisplayName(member)}`}
                            value={member.role || "viewer"}
                            disabled={actionId === member._id}
                            onChange={(event) =>
                              handleRoleChange(member._id, event.target.value)
                            }
                          >
                            <option value="viewer">Viewer</option>
                            <option value="editor">Editor</option>
                          </select>

                          <button
                            type="button"
                            className="sharing-icon-button sharing-remove"
                            title="Remove member"
                            aria-label={`Remove ${getDisplayName(member)}`}
                            disabled={actionId === member._id}
                            onClick={() => handleRemoveMember(member)}
                          >
                            <DeleteOutlineRounded />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="sharing-divider" />

          <section className="sharing-section">
            <div className="sharing-list-heading">
              <div className="sharing-section-heading">
                <div className="sharing-section-icon">
                  <MailOutlineRounded />
                </div>

                <div>
                  <h3>Pending invitations</h3>
                  <p>Invitations waiting for a response.</p>
                </div>
              </div>

              <span className="sharing-count">{invitations.length}</span>
            </div>

            {loading ? (
              <div className="sharing-loading">
                Loading invitations...
              </div>
            ) : invitations.length === 0 ? (
              <div className="sharing-empty">
                There are no pending invitations.
              </div>
            ) : (
              <div className="sharing-invitation-list">
                {invitations.map((invitation) => (
                  <div className="sharing-invitation" key={invitation._id}>
                    <div className="sharing-invitation-info">
                      <strong>{invitation.email}</strong>
                      <span>
                        {invitation.role === "editor" ? "Editor" : "Viewer"}
                        {" · "}
                        {invitation.expiresAt
                          ? `Expires ${new Date(
                              invitation.expiresAt
                            ).toLocaleDateString()}`
                          : "Pending"}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="sharing-revoke-button"
                      disabled={actionId === invitation._id}
                      onClick={() => handleRevokeInvitation(invitation)}
                    >
                      {actionId === invitation._id
                        ? "Revoking..."
                        : "Revoke"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <footer className="sharing-footer">
          <span>Workspace permissions are enforced by the server.</span>
          <button type="button" onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </div>
  );
}

export default WorkspaceSharingModal;