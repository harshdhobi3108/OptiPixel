
import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";

import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import AutorenewRoundedIcon from "@mui/icons-material/AutorenewRounded";

import EditWorkspace from "./EditWorkspace";
import "./Dropdown.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

/* -------------------------------------------------------------------------- */
/*                         OPTIPIXEL SHARING THEME                             */
/* -------------------------------------------------------------------------- */

const sharingStyles = {
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 10000,
    background: "rgba(0, 0, 0, 0.78)",
    backdropFilter: "blur(9px)",
    WebkitBackdropFilter: "blur(9px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    overflowY: "auto",
  },

  modal: {
    width: "100%",
    maxWidth: "680px",
    maxHeight: "min(780px, 92vh)",
    overflowY: "auto",
    background: "#1C1C1C",
    border: "1px solid #363636",
    borderRadius: "18px",
    boxShadow: "0 28px 90px rgba(0, 0, 0, 0.65)",
    color: "#F4F0E8",
  },

  header: {
    padding: "27px 30px 23px",
    background: "#151515",
    borderBottom: "1px solid #303030",
    position: "relative",
  },

  eyebrow: {
    display: "block",
    color: "#FF8A50",
    fontSize: "10px",
    fontWeight: 700,
    letterSpacing: "2px",
    marginBottom: "10px",
  },

  title: {
    margin: 0,
    fontSize: "25px",
    fontWeight: 650,
    letterSpacing: "-0.7px",
    color: "#F4F0E8",
  },

  subtitle: {
    margin: "8px 35px 0 0",
    color: "#AAA49A",
    fontSize: "13px",
    lineHeight: 1.7,
  },

  close: {
    position: "absolute",
    top: "22px",
    right: "23px",
    border: "1px solid #363636",
    background: "#242424",
    color: "#AAA49A",
    borderRadius: "10px",
    width: "36px",
    height: "36px",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
    transition: "all 0.2s ease",
  },

  content: {
    padding: "24px 30px 30px",
  },

  section: {
    marginBottom: "25px",
  },

  sectionTitle: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "13px",
  },

  sectionHeading: {
    margin: 0,
    fontSize: "11px",
    fontWeight: 750,
    letterSpacing: "1.3px",
    color: "#E8E1D7",
  },

  count: {
    color: "#FF8A50",
    fontSize: "10px",
    fontWeight: 750,
    letterSpacing: "0.7px",
    background: "rgba(255, 138, 80, 0.09)",
    border: "1px solid rgba(255, 138, 80, 0.2)",
    borderRadius: "20px",
    padding: "6px 10px",
  },

  inviteBox: {
    background: "#202020",
    border: "1px solid #363636",
    borderRadius: "13px",
    padding: "18px",
  },

  label: {
    display: "block",
    marginBottom: "8px",
    color: "#AAA49A",
    fontSize: "10px",
    fontWeight: 700,
    letterSpacing: "1px",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #3A3A3A",
    borderRadius: "9px",
    padding: "12px 13px",
    background: "#151515",
    color: "#F4F0E8",
    fontSize: "13px",
    outline: "none",
    transition: "border-color 0.2s ease",
  },

  select: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #3A3A3A",
    borderRadius: "9px",
    padding: "12px 13px",
    background: "#151515",
    color: "#F4F0E8",
    fontSize: "12px",
    outline: "none",
    cursor: "pointer",
  },

  primaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    border: "1px solid #FF8A50",
    borderRadius: "9px",
    padding: "12px 17px",
    background: "#FF8A50",
    color: "#171411",
    fontSize: "12px",
    fontWeight: 750,
    cursor: "pointer",
    minHeight: "41px",
    transition: "all 0.2s ease",
  },

  secondaryButton: {
    display: "inline-flex",
    alignItems: "center",
    border: "1px solid #3A3A3A",
    borderRadius: "9px",
    padding: "10px 13px",
    background: "#242424",
    color: "#D4CEC4",
    fontSize: "11px",
    fontWeight: 650,
    cursor: "pointer",
    transition: "all 0.2s ease",
  },

  memberCard: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "13px 14px",
    background: "#202020",
    border: "1px solid #343434",
    borderRadius: "11px",
    marginBottom: "9px",
    minWidth: 0,
    transition: "border-color 0.2s ease",
  },

  avatar: {
    width: "38px",
    height: "38px",
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    borderRadius: "11px",
    background: "rgba(255, 138, 80, 0.13)",
    border: "1px solid rgba(255, 138, 80, 0.2)",
    color: "#FF9B6B",
    fontSize: "12px",
    fontWeight: 750,
  },

  memberInfo: {
    flex: 1,
    minWidth: 0,
  },

  memberName: {
    color: "#F4F0E8",
    fontSize: "12px",
    fontWeight: 700,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  memberEmail: {
    marginTop: "5px",
    color: "#8F8A82",
    fontSize: "11px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  roleSelect: {
    width: "105px",
    flexShrink: 0,
    border: "1px solid #3A3A3A",
    borderRadius: "8px",
    padding: "8px 7px",
    background: "#171717",
    color: "#D4CEC4",
    fontSize: "11px",
    outline: "none",
    cursor: "pointer",
  },

  ownerTag: {
    flexShrink: 0,
    padding: "6px 10px",
    borderRadius: "20px",
    background: "rgba(255, 138, 80, 0.12)",
    border: "1px solid rgba(255, 138, 80, 0.22)",
    color: "#FF9B6B",
    fontSize: "9px",
    fontWeight: 750,
    letterSpacing: "0.5px",
  },

  removeButton: {
    border: "1px solid rgba(255, 105, 90, 0.17)",
    background: "rgba(255, 105, 90, 0.08)",
    color: "#F08070",
    width: "33px",
    height: "33px",
    borderRadius: "8px",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
    flexShrink: 0,
    transition: "all 0.2s ease",
  },

  pendingTag: {
    padding: "6px 9px",
    borderRadius: "20px",
    background: "rgba(255, 185, 90, 0.1)",
    border: "1px solid rgba(255, 185, 90, 0.18)",
    color: "#E8B76F",
    fontSize: "9px",
    fontWeight: 750,
    letterSpacing: "0.4px",
    flexShrink: 0,
  },

  message: {
    padding: "11px 13px",
    borderRadius: "9px",
    fontSize: "12px",
    lineHeight: 1.6,
    marginBottom: "15px",
  },

  empty: {
    padding: "23px 18px",
    textAlign: "center",
    background: "#202020",
    border: "1px dashed #414141",
    borderRadius: "10px",
    color: "#969087",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  loading: {
    padding: "25px",
    textAlign: "center",
    color: "#AAA49A",
    fontSize: "12px",
  },
};

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
};

const getDisplayName = (person) => {
  if (!person) return "OptiPixel user";

  return (
    person.name ||
    person.username ||
    person.email ||
    "OptiPixel user"
  );
};

/* -------------------------------------------------------------------------- */
/*                         WORKSPACE SHARING MODAL                            */
/* -------------------------------------------------------------------------- */

const WorkspaceSharingModal = ({ workspaceDetails, onClose }) => {
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);

  const [memberCount, setMemberCount] = useState(
    Number(workspaceDetails?.memberCount) || 0
  );

  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("viewer");

  const [isLoading, setIsLoading] = useState(true);
  const [isInviting, setIsInviting] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState(null);
  const [removingMemberId, setRemovingMemberId] = useState(null);
  const [revokingInvitationId, setRevokingInvitationId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const workspaceId = workspaceDetails?._id;

  const loadSharingData = useCallback(async () => {
    if (!workspaceId) {
      setError("Workspace ID is missing. Please refresh the page.");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError("");

      const response = await axios.get(
        `${API_URL}/sharing/workspaces/${encodeURIComponent(
          workspaceId
        )}/members`,
        { withCredentials: true }
      );

      const data = response.data || {};

      // Support the common response shapes used by the sharing API.
      const returnedMembers =
        data.members ??
        data.workspace?.members ??
        data.data?.members ??
        data.collaborators ??
        [];

      const returnedInvitations =
        data.invitations ??
        data.pendingInvitations ??
        data.workspace?.invitations ??
        data.data?.invitations ??
        [];

      const safeMembers = Array.isArray(returnedMembers)
        ? returnedMembers
        : [];

      const safeInvitations = Array.isArray(returnedInvitations)
        ? returnedInvitations
        : [];

      setMembers(safeMembers);
      setInvitations(safeInvitations);

      // Prefer the count returned by the backend. The workspace list
      // endpoint already provides memberCount in the current implementation.
      const backendCount =
        data.memberCount ??
        data.workspace?.memberCount ??
        data.data?.memberCount;

      if (
        backendCount !== undefined &&
        backendCount !== null &&
        Number.isFinite(Number(backendCount))
      ) {
        setMemberCount(Number(backendCount));
      } else if (safeMembers.length > 0) {
        setMemberCount(safeMembers.length);
      } else if (
        Number.isFinite(Number(workspaceDetails?.memberCount))
      ) {
        setMemberCount(Number(workspaceDetails?.memberCount) || 0);
      } else {
        setMemberCount(0);
      }
    } catch (requestError) {
      console.error(
        "Unable to load workspace members:",
        requestError.response?.data || requestError
      );

      setError(
        requestError.response?.data?.message ||
          "Unable to load workspace members. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, workspaceDetails?.memberCount]);

  useEffect(() => {
    loadSharingData();
  }, [loadSharingData]);

  const handleInvite = async (event) => {
    event.preventDefault();

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setError("Please enter the email address of the user.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setIsInviting(true);
      setError("");
      setSuccess("");

      const response = await axios.post(
        `${API_URL}/sharing/workspaces/${encodeURIComponent(
          workspaceId
        )}/invitations`,
        {
          email: cleanEmail,
          role: inviteRole,
        },
        { withCredentials: true }
      );

      setEmail("");
      setInviteRole("viewer");

      setSuccess(
        response.data?.message || "Invitation sent successfully."
      );

      await loadSharingData();
    } catch (requestError) {
      console.error(
        "Unable to send workspace invitation:",
        requestError.response?.data || requestError
      );

      setError(
        requestError.response?.data?.message ||
          "Unable to send invitation. Please check the email and try again."
      );
    } finally {
      setIsInviting(false);
    }
  };

  const handleChangeRole = async (memberId, role) => {
    if (!memberId || !role) return;

    try {
      setUpdatingMemberId(memberId);
      setError("");
      setSuccess("");

      await axios.patch(
        `${API_URL}/sharing/workspaces/${encodeURIComponent(
          workspaceId
        )}/members/${encodeURIComponent(memberId)}`,
        { role },
        { withCredentials: true }
      );

      setSuccess("Member role updated successfully.");
      await loadSharingData();
    } catch (requestError) {
      console.error(
        "Unable to update member role:",
        requestError.response?.data || requestError
      );

      setError(
        requestError.response?.data?.message ||
          "Unable to update this member's role."
      );
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleRemoveMember = async (member) => {
    const memberId = member?._id || member?.userId;

    if (!memberId || removingMemberId) return;

    const name = getDisplayName(member);

    const confirmed = window.confirm(
      `Remove ${name} from this workspace? They will lose access to its images and files.`
    );

    if (!confirmed) return;

    try {
      setRemovingMemberId(memberId);
      setError("");
      setSuccess("");

      await axios.delete(
        `${API_URL}/sharing/workspaces/${encodeURIComponent(
          workspaceId
        )}/members/${encodeURIComponent(memberId)}`,
        { withCredentials: true }
      );

      setSuccess(`${name} has been removed from this workspace.`);
      await loadSharingData();
    } catch (requestError) {
      console.error(
        "Unable to remove workspace member:",
        requestError.response?.data || requestError
      );

      setError(
        requestError.response?.data?.message ||
          "Unable to remove this member."
      );
    } finally {
      setRemovingMemberId(null);
    }
  };

  const handleRevokeInvitation = async (invitation) => {
    const invitationId = invitation?._id;

    if (!invitationId || revokingInvitationId) return;

    const confirmed = window.confirm(
      `Revoke the pending invitation sent to ${invitation.email}?`
    );

    if (!confirmed) return;

    try {
      setRevokingInvitationId(invitationId);
      setError("");
      setSuccess("");

      await axios.delete(
        `${API_URL}/sharing/workspaces/${encodeURIComponent(
          workspaceId
        )}/invitations/${encodeURIComponent(invitationId)}`,
        { withCredentials: true }
      );

      setSuccess("Invitation revoked successfully.");
      await loadSharingData();
    } catch (requestError) {
      console.error(
        "Unable to revoke invitation:",
        requestError.response?.data || requestError
      );

      setError(
        requestError.response?.data?.message ||
          "Unable to revoke this invitation."
      );
    } finally {
      setRevokingInvitationId(null);
    }
  };

  return createPortal(
    <div
      style={sharingStyles.overlay}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        style={sharingStyles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-sharing-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div style={sharingStyles.header}>
          <span style={sharingStyles.eyebrow}>
            WORKSPACE COLLABORATION
          </span>

          <button
            type="button"
            style={sharingStyles.close}
            onClick={onClose}
            aria-label="Close sharing dialog"
          >
            <CloseRoundedIcon fontSize="small" />
          </button>

          <h2 id="workspace-sharing-title" style={sharingStyles.title}>
            Share workspace
          </h2>

          <p style={sharingStyles.subtitle}>
            Invite people to collaborate on{" "}
            <strong style={{ color: "#F4F0E8" }}>
              {workspaceDetails?.name}
            </strong>
            . Control who can view, upload, and manage workspace images.
          </p>
        </div>

        <div style={sharingStyles.content}>
          {error && (
            <div
              role="alert"
              style={{
                ...sharingStyles.message,
                background: "rgba(255, 105, 90, 0.09)",
                color: "#F18B7D",
                border: "1px solid rgba(255, 105, 90, 0.2)",
              }}
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              style={{
                ...sharingStyles.message,
                background: "rgba(77, 128, 97, 0.12)",
                color: "#8BC49B",
                border: "1px solid rgba(77, 128, 97, 0.25)",
              }}
            >
              {success}
            </div>
          )}

          {/* Invite form */}
          <section style={sharingStyles.section}>
            <div style={sharingStyles.sectionTitle}>
              <h3 style={sharingStyles.sectionHeading}>
                INVITE A COLLABORATOR
              </h3>
            </div>

            <form
              style={sharingStyles.inviteBox}
              onSubmit={handleInvite}
            >
              <div style={{ marginBottom: "14px" }}>
                <label
                  htmlFor="sharing-invite-email"
                  style={sharingStyles.label}
                >
                  OPTIPIXEL ACCOUNT EMAIL
                </label>

                <input
                  id="sharing-invite-email"
                  type="email"
                  style={sharingStyles.input}
                  placeholder="Enter their registered email address"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={isInviting}
                  required
                />
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  alignItems: "flex-end",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: "1 1 150px" }}>
                  <label
                    htmlFor="sharing-invite-role"
                    style={sharingStyles.label}
                  >
                    ACCESS LEVEL
                  </label>

                  <select
                    id="sharing-invite-role"
                    style={sharingStyles.select}
                    value={inviteRole}
                    onChange={(event) =>
                      setInviteRole(event.target.value)
                    }
                    disabled={isInviting}
                  >
                    <option value="viewer">Viewer — View only</option>
                    <option value="editor">Editor — Manage images</option>
                  </select>
                </div>

                <button
                  type="submit"
                  style={{
                    ...sharingStyles.primaryButton,
                    opacity: isInviting ? 0.65 : 1,
                    cursor: isInviting ? "wait" : "pointer",
                  }}
                  disabled={isInviting}
                >
                  <PersonAddAlt1OutlinedIcon fontSize="small" />
                  {isInviting ? "Sending..." : "Send invitation"}
                </button>
              </div>

              <p
                style={{
                  margin: "13px 0 0",
                  color: "#858078",
                  fontSize: "10px",
                  lineHeight: 1.6,
                }}
              >
                Invitations can only be sent to existing OptiPixel
                accounts. The recipient must accept the invitation
                before they can access this workspace.
              </p>
            </form>
          </section>

          {/* Members */}
          <section style={sharingStyles.section}>
            <div style={sharingStyles.sectionTitle}>
              <h3 style={sharingStyles.sectionHeading}>
                WORKSPACE MEMBERS
              </h3>

              <span style={sharingStyles.count}>
                {memberCount} {memberCount === 1 ? "MEMBER" : "MEMBERS"}
              </span>
            </div>

            {isLoading ? (
              <div style={sharingStyles.loading}>
                Loading workspace members...
              </div>
            ) : members.length === 0 ? (
              <div style={sharingStyles.empty}>
                {memberCount > 0
                  ? `${memberCount} accepted ${
                      memberCount === 1 ? "member exists" : "members exist"
                    }, but their profile details were not returned by the sharing API.`
                  : "No collaborators have joined this workspace yet."}
              </div>
            ) : (
              members.map((member, index) => {
                const memberId =
                  member._id || member.userId || member.id;

                const name = getDisplayName(member);

                const isOwner =
                  member.role === "owner" ||
                  member.isOwner === true;

                return (
                  <div
                    key={memberId || `${name}-${index}`}
                    style={sharingStyles.memberCard}
                  >
                    <div style={sharingStyles.avatar}>
                      {getInitials(name)}
                    </div>

                    <div style={sharingStyles.memberInfo}>
                      <div style={sharingStyles.memberName}>
                        {name}
                      </div>

                      <div style={sharingStyles.memberEmail}>
                        {member.email || ""}
                      </div>
                    </div>

                    {isOwner ? (
                      <span style={sharingStyles.ownerTag}>OWNER</span>
                    ) : (
                      <>
                        <select
                          aria-label={`Change role for ${name}`}
                          style={sharingStyles.roleSelect}
                          value={member.role || "viewer"}
                          disabled={
                            updatingMemberId === memberId ||
                            removingMemberId === memberId ||
                            !memberId
                          }
                          onChange={(event) =>
                            handleChangeRole(
                              memberId,
                              event.target.value
                            )
                          }
                        >
                          <option value="viewer">Viewer</option>
                          <option value="editor">Editor</option>
                        </select>

                        <button
                          type="button"
                          style={{
                            ...sharingStyles.removeButton,
                            opacity:
                              removingMemberId === memberId ? 0.5 : 1,
                          }}
                          title="Remove member"
                          aria-label={`Remove ${name}`}
                          disabled={
                            removingMemberId === memberId ||
                            updatingMemberId === memberId ||
                            !memberId
                          }
                          onClick={() => handleRemoveMember(member)}
                        >
                          <DeleteOutlineRounded fontSize="small" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {/* Pending invitations */}
          <section style={sharingStyles.section}>
            <div style={sharingStyles.sectionTitle}>
              <h3 style={sharingStyles.sectionHeading}>
                PENDING INVITATIONS
              </h3>

              <span style={sharingStyles.count}>
                {invitations.length}{" "}
                {invitations.length === 1 ? "INVITATION" : "INVITATIONS"}
              </span>
            </div>

            {isLoading ? (
              <div style={sharingStyles.loading}>
                Loading invitations...
              </div>
            ) : invitations.length === 0 ? (
              <div style={sharingStyles.empty}>
                <MailOutlineRoundedIcon
                  style={{
                    fontSize: "22px",
                    marginBottom: "7px",
                    color: "#FF8A50",
                  }}
                />
                <div>No pending invitations.</div>
              </div>
            ) : (
              invitations.map((invitation) => (
                <div
                  key={invitation._id}
                  style={sharingStyles.memberCard}
                >
                  <div
                    style={{
                      ...sharingStyles.avatar,
                      background: "rgba(255, 185, 90, 0.1)",
                      border: "1px solid rgba(255, 185, 90, 0.2)",
                      color: "#E8B76F",
                    }}
                  >
                    <MailOutlineRoundedIcon fontSize="small" />
                  </div>

                  <div style={sharingStyles.memberInfo}>
                    <div style={sharingStyles.memberName}>
                      {invitation.email}
                    </div>

                    <div style={sharingStyles.memberEmail}>
                      {String(invitation.role || "viewer").toUpperCase()}
                      {" · "}
                      {invitation.expiresAt
                        ? `Expires ${new Date(
                            invitation.expiresAt
                          ).toLocaleDateString()}`
                        : "Awaiting response"}
                    </div>
                  </div>

                  <span style={sharingStyles.pendingTag}>PENDING</span>

                  <button
                    type="button"
                    style={sharingStyles.removeButton}
                    title="Revoke invitation"
                    aria-label={`Revoke invitation for ${invitation.email}`}
                    disabled={
                      revokingInvitationId === invitation._id
                    }
                    onClick={() => handleRevokeInvitation(invitation)}
                  >
                    <CloseRoundedIcon fontSize="small" />
                  </button>
                </div>
              ))
            )}
          </section>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              paddingTop: "4px",
              borderTop: "1px solid #303030",
              paddingBottom: "2px",
              marginTop: "4px",
            }}
          >
            <button
              type="button"
              style={sharingStyles.secondaryButton}
              onClick={loadSharingData}
              disabled={isLoading}
            >
              <AutorenewRoundedIcon
                fontSize="inherit"
                style={{
                  verticalAlign: "middle",
                  marginRight: "6px",
                }}
              />
              {isLoading ? "Refreshing..." : "Refresh members"}
            </button>

            <button
              type="button"
              style={sharingStyles.primaryButton}
              onClick={onClose}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

/* -------------------------------------------------------------------------- */
/*                            DROPDOWN WORKSPACE                               */
/* -------------------------------------------------------------------------- */

const DropdownWorkspace = ({
  workspaceDetails,
  updateWorkspaceName,
  removeWorkspace,
  onWorkspaceProtectionChange,
}) => {
  const [showEdit, setShowEdit] = useState(false);
  const [showProtection, setShowProtection] = useState(false);
  const [showSharing, setShowSharing] = useState(false);

  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingProtection, setIsSavingProtection] = useState(false);

  const [isLocked, setIsLocked] = useState(
    Boolean(workspaceDetails?.isLocked)
  );

  const [protectionMode, setProtectionMode] = useState("set");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const workspaceName = workspaceDetails?.name;

  const isOwner =
    workspaceDetails?.isOwner === true ||
    workspaceDetails?.role === "owner";

  const protectionEndpoint = `${API_URL}/pic/workspace/${encodeURIComponent(
    workspaceName || ""
  )}/protection`;

  useEffect(() => {
    setIsLocked(Boolean(workspaceDetails?.isLocked));
  }, [workspaceDetails?.isLocked]);

  const resetProtectionForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
    setShowPasswords(false);
  };

  useEffect(() => {
    if (!showEdit && !showProtection && !showSharing) return;

    const previousOverflow = document.body.style.overflow;

    const handleEscape = (event) => {
      if (event.key !== "Escape") return;

      event.stopPropagation();

      if (showSharing) {
        setShowSharing(false);
      } else if (showProtection && !isSavingProtection) {
        setShowProtection(false);
        resetProtectionForm();
      } else if (showEdit) {
        setShowEdit(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [
    showEdit,
    showProtection,
    showSharing,
    isSavingProtection,
  ]);

  const handleDelete = async () => {
    if (!isOwner || !workspaceName || isDeleting) return;

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${workspaceName}" and all its images?`
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);

      const response = await axios.delete(
        `${API_URL}/pic/deleteWS/${encodeURIComponent(workspaceName)}`,
        { withCredentials: true }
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

      if (statusCode === 423) {
        errorMessage =
          "This workspace is protected. Unlock it before deleting it.";
      } else if (statusCode === 502) {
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
    if (!isOwner) return;
    setShowEdit(true);
  };

  const closeEdit = () => {
    setShowEdit(false);
  };

  const openProtection = () => {
    if (!isOwner) return;

    setProtectionMode(isLocked ? "change" : "set");
    resetProtectionForm();
    setShowProtection(true);
  };

  const closeProtection = () => {
    if (isSavingProtection) return;

    setShowProtection(false);
    resetProtectionForm();
  };

  const validateProtectionForm = () => {
    setPasswordError("");

    if (!workspaceName) {
      setPasswordError("Workspace information is missing.");
      return false;
    }

    if (protectionMode !== "set" && !currentPassword) {
      setPasswordError("Please enter your current password.");
      return false;
    }

    if (protectionMode !== "remove") {
      if (!newPassword) {
        setPasswordError("Please enter a new password.");
        return false;
      }

      if (newPassword.length < 8 || newPassword.length > 128) {
        setPasswordError(
          "Password must contain between 8 and 128 characters."
        );
        return false;
      }

      if (newPassword !== confirmPassword) {
        setPasswordError("The passwords do not match.");
        return false;
      }
    }

    return true;
  };

  const handleSaveProtection = async (event) => {
    event.preventDefault();

    if (
      !isOwner ||
      isSavingProtection ||
      !validateProtectionForm()
    ) {
      return;
    }

    try {
      setIsSavingProtection(true);
      setPasswordError("");

      if (protectionMode === "remove") {
        await axios.delete(protectionEndpoint, {
          withCredentials: true,
          data: { currentPassword },
        });

        setIsLocked(false);

        if (typeof onWorkspaceProtectionChange === "function") {
          onWorkspaceProtectionChange(workspaceName, false);
        }

        window.alert("Workspace password protection has been removed.");
      } else {
        const payload = { newPassword };

        if (protectionMode === "change") {
          payload.currentPassword = currentPassword;
        }

        await axios.post(protectionEndpoint, payload, {
          withCredentials: true,
        });

        setIsLocked(true);

        if (typeof onWorkspaceProtectionChange === "function") {
          onWorkspaceProtectionChange(workspaceName, true);
        }

        window.alert(
          protectionMode === "set"
            ? "Workspace password protection enabled successfully."
            : "Workspace password changed successfully."
        );
      }

      setShowProtection(false);
      resetProtectionForm();
    } catch (error) {
      console.error(
        "Workspace protection update failed:",
        error.response?.data || error
      );

      const statusCode = error.response?.status;

      let message =
        error.response?.data?.message ||
        "Unable to update workspace protection. Please try again.";

      if (statusCode === 423) {
        message =
          "This workspace is currently locked. Unlock it before changing its protection.";
      } else if (statusCode === 401 || statusCode === 403) {
        message =
          "Your session may have expired, or your current password is incorrect.";
      } else if (statusCode === 400 || statusCode === 429) {
        message =
          error.response?.data?.message ||
          "Please check your password and try again.";
      } else if (!error.response) {
        message =
          "Unable to connect to the server. Please check your connection.";
      }

      setPasswordError(message);
    } finally {
      setIsSavingProtection(false);
    }
  };

  const renderProtectionModal = () => {
    if (!showProtection) return null;

    const isRemoving = protectionMode === "remove";

    const title = isRemoving
      ? "Remove protection"
      : protectionMode === "change"
        ? "Change workspace password"
        : "Protect your workspace";

    const description = isRemoving
      ? "Verify your current password to remove workspace protection."
      : protectionMode === "change"
        ? "Verify your current password and choose a new one."
        : "Create a password to keep this workspace private.";

    return createPortal(
      <div
        className="popup-modal workspace-protection-modal"
        role="presentation"
        onMouseDown={(event) => {
          event.stopPropagation();

          if (
            event.target === event.currentTarget &&
            !isSavingProtection
          ) {
            closeProtection();
          }
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="popup-form-container workspace-protection-container"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-protection-title"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="workspace-protection-header">
            <div className="workspace-protection-icon">
              {isRemoving ? (
                <LockOpenOutlinedIcon />
              ) : (
                <LockOutlinedIcon />
              )}
            </div>

            <button
              type="button"
              className="workspace-protection-close"
              onClick={closeProtection}
              disabled={isSavingProtection}
              aria-label="Close protection dialog"
            >
              <CloseRoundedIcon />
            </button>

            <span className="workspace-protection-eyebrow">
              WORKSPACE SECURITY
            </span>

            <h2 id="workspace-protection-title">{title}</h2>

            <p>{description}</p>

            <span className="workspace-protection-workspace">
              {workspaceName}
            </span>
          </div>

          <form onSubmit={handleSaveProtection}>
            <div className="workspace-protection-body">
              {protectionMode !== "set" && (
                <div className="workspace-password-field">
                  <label htmlFor="workspace-current-password">
                    CURRENT PASSWORD
                  </label>

                  <input
                    id="workspace-current-password"
                    type={showPasswords ? "text" : "password"}
                    value={currentPassword}
                    onChange={(event) =>
                      setCurrentPassword(event.target.value)
                    }
                    placeholder="Enter current password"
                    autoComplete="current-password"
                    disabled={isSavingProtection}
                    required
                  />
                </div>
              )}

              {!isRemoving && (
                <>
                  <div className="workspace-password-field">
                    <label htmlFor="workspace-new-password">
                      {protectionMode === "change"
                        ? "NEW PASSWORD"
                        : "CREATE PASSWORD"}
                    </label>

                    <input
                      id="workspace-new-password"
                      type={showPasswords ? "text" : "password"}
                      value={newPassword}
                      onChange={(event) =>
                        setNewPassword(event.target.value)
                      }
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      disabled={isSavingProtection}
                      required
                    />
                  </div>

                  <div className="workspace-password-field">
                    <label htmlFor="workspace-confirm-password">
                      CONFIRM PASSWORD
                    </label>

                    <input
                      id="workspace-confirm-password"
                      type={showPasswords ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Enter password again"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      disabled={isSavingProtection}
                      required
                    />
                  </div>
                </>
              )}

              <button
                type="button"
                className="workspace-password-visibility"
                onClick={() =>
                  setShowPasswords((previous) => !previous)
                }
                disabled={isSavingProtection}
              >
                {showPasswords ? (
                  <VisibilityOffOutlinedIcon />
                ) : (
                  <VisibilityOutlinedIcon />
                )}

                {showPasswords ? "Hide passwords" : "Show passwords"}
              </button>

              {!isRemoving && (
                <p className="workspace-protection-hint">
                  Use 8–128 characters. Your password is securely hashed
                  before it is stored.
                </p>
              )}

              {passwordError && (
                <div className="workspace-protection-error" role="alert">
                  {passwordError}
                </div>
              )}
            </div>

            <div className="workspace-protection-footer">
              <button
                type="button"
                className="workspace-protection-cancel"
                onClick={closeProtection}
                disabled={isSavingProtection}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`workspace-protection-submit ${
                  isRemoving ? "is-removing" : ""
                }`}
                disabled={isSavingProtection}
              >
                {isSavingProtection
                  ? "Please wait..."
                  : isRemoving
                    ? "Remove protection"
                    : protectionMode === "change"
                      ? "Update password"
                      : "Enable protection"}
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <>
      <ul className="workspace-list" aria-label="Workspace actions">
        {isOwner ? (
          <>
            <li>
              <button
                type="button"
                className="workspace-btn"
                onClick={handleEdit}
                disabled={isDeleting || isSavingProtection}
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
                className="workspace-btn"
                onClick={() => setShowSharing(true)}
                disabled={isDeleting || isSavingProtection}
              >
                <span className="workspace-action-icon">
                  <PeopleAltOutlinedIcon />
                </span>
                <span>Share workspace</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className="workspace-btn workspace-protection-btn"
                onClick={openProtection}
                disabled={isDeleting || isSavingProtection}
              >
                <span className="workspace-action-icon">
                  {isLocked ? (
                    <LockOutlinedIcon />
                  ) : (
                    <LockOpenOutlinedIcon />
                  )}
                </span>

                <span>
                  {isLocked
                    ? "Change / remove password"
                    : "Set workspace password"}
                </span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className="workspace-btn workspace-delete-btn"
                onClick={handleDelete}
                disabled={isDeleting || isSavingProtection}
              >
                <span className="workspace-action-icon">
                  <DeleteOutlineRoundedIcon />
                </span>

                <span>
                  {isDeleting ? "Deleting..." : "Delete workspace"}
                </span>
              </button>
            </li>
          </>
        ) : (
          <li>
            <div
              className="workspace-btn"
              style={{
                cursor: "default",
                opacity: 0.8,
                pointerEvents: "none",
              }}
            >
              <span className="workspace-action-icon">
                <PeopleAltOutlinedIcon />
              </span>
              <span>
                {workspaceDetails?.role === "editor"
                  ? "Editor access"
                  : "Viewer access"}
              </span>
            </div>
          </li>
        )}
      </ul>

      {showEdit &&
        isOwner &&
        createPortal(
          <div
            className="popup-modal dropdown-edit-modal"
            role="presentation"
            onMouseDown={(event) => {
              event.stopPropagation();

              if (event.target === event.currentTarget) {
                closeEdit();
              }
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="popup-form-container dropdown-edit-container"
              role="dialog"
              aria-modal="true"
              aria-label="Edit workspace"
              onMouseDown={(event) => event.stopPropagation()}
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

      {showSharing && isOwner && (
        <WorkspaceSharingModal
          workspaceDetails={workspaceDetails}
          onClose={() => setShowSharing(false)}
        />
      )}

      {renderProtectionModal()}
    </>
  );
};

export default DropdownWorkspace;
