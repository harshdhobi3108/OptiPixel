
const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const WS = require("../schemas/workspaceSchema");

// =============================================
// ROLE DEFINITIONS
// =============================================

const ROLES = Object.freeze({
  OWNER: "owner",
  EDITOR: "editor",
  VIEWER: "viewer",
});

const ROLE_PERMISSIONS = Object.freeze({
  owner: [
    "view",
    "upload",
    "editImage",
    "deleteImage",
    "manageMembers",
    "manageWorkspace",
    "manageProtection",
  ],

  editor: [
    "view",
    "upload",
    "editImage",
    "deleteImage",
  ],

  viewer: [
    "view",
  ],
});

// =============================================
// RESPONSE HELPER
// =============================================

const sendError = (res, status, message) => {
  return res.status(status).json({
    success: false,
    message,
  });
};

// =============================================
// ID HELPERS
// =============================================

const getId = (value) => {
  if (!value) return "";

  if (typeof value === "object" && value._id) {
    return String(value._id);
  }

  return String(value);
};

const isValidObjectId = (value) => {
  return mongoose.Types.ObjectId.isValid(value);
};

// =============================================
// SAFE PERMISSION CHECK
// =============================================

const hasWorkspacePermission = (access, permission) => {
  return Boolean(
    access &&
    Array.isArray(access.permissions) &&
    access.permissions.includes(permission)
  );
};

// =============================================
// GET WORKSPACE ACCESS
// IMPORTANT: KEEP THIS FUNCTION SYNCHRONOUS
// =============================================

const getWorkspaceAccess = (workspace, userId) => {
  if (!workspace || !userId) {
    return null;
  }

  const currentUserId = getId(userId);
  const ownerId = getId(workspace.uid);

  // Owner always has full access.
  if (
    currentUserId &&
    ownerId &&
    ownerId === currentUserId
  ) {
    return {
      workspace,
      role: ROLES.OWNER,
      isOwner: true,
      isMember: false,
      permissions: ROLE_PERMISSIONS.owner,
    };
  }

  // Find shared workspace member.
  const member = (workspace.members || []).find(
    (item) => getId(item.user) === currentUserId
  );

  if (!member) {
    return null;
  }

  const role = member.role;

  if (!ROLE_PERMISSIONS[role]) {
    return null;
  }

  return {
    workspace,
    role,
    isOwner: false,
    isMember: true,
    permissions: ROLE_PERMISSIONS[role],
  };
};

// =============================================
// FIND ACCESSIBLE WORKSPACE
// =============================================

const findAccessibleWorkspace = async ({
  userId,
  workspaceId,
  workspaceName,
  select,
}) => {
  if (!userId) {
    return null;
  }

  const query = {};

  if (workspaceId) {
    if (!isValidObjectId(workspaceId)) {
      return null;
    }

    query._id = workspaceId;
  } else if (workspaceName) {
    query.name = workspaceName;
  } else {
    return null;
  }

  query.$or = [
    { uid: userId },
    { "members.user": userId },
  ];

  let workspaceQuery = WS.findOne(query);

  if (select) {
    workspaceQuery = workspaceQuery.select(select);
  }

  const workspace = await workspaceQuery;

  if (!workspace) {
    return null;
  }

  const access = getWorkspaceAccess(workspace, userId);

  if (!access || !hasWorkspacePermission(access, "view")) {
    return null;
  }

  return access;
};

// =============================================
// ROLE AUTHORIZATION
// =============================================

const requireWorkspaceRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      if (!req.user?.id) {
        return sendError(
          res,
          StatusCodes.UNAUTHORIZED,
          "Authentication is required."
        );
      }

      const workspaceName =
        req.params?.WSname ||
        req.body?.WSname ||
        req.get?.("X-Workspace-Name");

      const workspaceId =
        req.params?.workspaceId ||
        req.body?.workspaceId;

      const access = await findAccessibleWorkspace({
        userId: req.user.id,
        workspaceId,
        workspaceName,
      });

      if (!access) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      if (!allowedRoles.includes(access.role)) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "You do not have permission to perform this action."
        );
      }

      req.workspace = access.workspace;
      req.workspaceAccess = access;
      req.workspaceRole = access.role;

      return next();
    } catch (error) {
      console.error("Workspace role authorization error:", error);

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to verify workspace permissions."
      );
    }
  };
};

// =============================================
// PERMISSION AUTHORIZATION
// =============================================

const requireWorkspacePermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user?.id) {
        return sendError(
          res,
          StatusCodes.UNAUTHORIZED,
          "Authentication is required."
        );
      }

      const workspaceName =
        req.params?.WSname ||
        req.body?.WSname ||
        req.get?.("X-Workspace-Name");

      const workspaceId =
        req.params?.workspaceId ||
        req.body?.workspaceId;

      const access = await findAccessibleWorkspace({
        userId: req.user.id,
        workspaceId,
        workspaceName,
      });

      if (!access) {
        return sendError(
          res,
          StatusCodes.NOT_FOUND,
          "Workspace not found or you do not have access."
        );
      }

      if (!hasWorkspacePermission(access, permission)) {
        return sendError(
          res,
          StatusCodes.FORBIDDEN,
          "You do not have permission to perform this action."
        );
      }

      req.workspace = access.workspace;
      req.workspaceAccess = access;
      req.workspaceRole = access.role;

      return next();
    } catch (error) {
      console.error(
        "Workspace permission authorization error:",
        error
      );

      return sendError(
        res,
        StatusCodes.INTERNAL_SERVER_ERROR,
        "Unable to verify workspace permissions."
      );
    }
  };
};

// =============================================
// EXPORTS
// =============================================

module.exports = {
  ROLES,
  ROLE_PERMISSIONS,
  getWorkspaceAccess,
  findAccessibleWorkspace,
  requireWorkspaceRole,
  requireWorkspacePermission,
  hasWorkspacePermission,
};
