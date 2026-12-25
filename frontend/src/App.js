
import React, {
  useContext,
  useEffect,
  useRef,
} from "react";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import axios from "axios";

import Navbar from "./components/Navbar/Navbar";
import Dashboard from "./components/Dashboard/Dashboard";
import AboutUs from "./components/About-us/aboutus";
import SignupForm from "./components/Authorization/SignupForm";
import LoginForm from "./components/Authorization/LoginForm";
import Profile from "./components/Profile/Profile";
import WorkspaceUser from "./components/Workspace/WorkspaceUser";
import WorkspaceDetails from "./components/Workspace/WorkspaceDetails";
import Home from "./components/Home/Home";

// Workspace invitations
import Invitations from "./pages/Invitations";

import { AuthContext } from "./context/AuthContext";

// ---------------------------------------------
// API CONFIGURATION
// ---------------------------------------------

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

// ---------------------------------------------
// WORKSPACE ROUTE LOCK OBSERVER
// ---------------------------------------------

function WorkspaceRouteLockObserver() {
  const location = useLocation();
  const previousPathRef = useRef(null);

  useEffect(() => {
    const currentPath = location.pathname;
    const previousPath = previousPathRef.current;

    // Store the initial route.
    // This also ensures a browser refresh does not trigger a lock.
    if (previousPath === null) {
      previousPathRef.current = currentPath;
      return;
    }

    // Update the previous route immediately.
    previousPathRef.current = currentPath;

    // Match workspace detail routes:
    // /workspace-user/:WSname
    const workspaceRoutePattern = /^\/workspace-user\/([^/]+)\/?$/;

    const previousMatch = previousPath.match(
      workspaceRoutePattern
    );

    // No previous workspace detail route means nothing to lock.
    if (!previousMatch) {
      return;
    }

    // Navigating within the same workspace should not lock it.
    const previousWorkspaceName = decodeURIComponent(
      previousMatch[1]
    );

    const currentMatch = currentPath.match(
      workspaceRoutePattern
    );

    const currentWorkspaceName = currentMatch
      ? decodeURIComponent(currentMatch[1])
      : null;

    if (
      currentWorkspaceName &&
      currentWorkspaceName === previousWorkspaceName
    ) {
      return;
    }

    // Lock only the workspace being left.
    // This does not run on a full page refresh.
    const lockPreviousWorkspace = async () => {
      try {
        await axios.post(
          `${API_URL}/pic/workspace/${encodeURIComponent(
            previousWorkspaceName
          )}/lock`,
          {},
          {
            withCredentials: true,
          }
        );
      } catch (error) {
        // Logout may already have invalidated the session.
        // The server-side unlock version handles that case.
        if (error.response?.status !== 401) {
          console.error(
            "Unable to lock previous workspace:",
            error.response?.data?.message || error.message
          );
        }
      }
    };

    lockPreviousWorkspace();
  }, [location.pathname]);

  return null;
}

// ---------------------------------------------
// AUTHENTICATION LOADING SCREEN
// ---------------------------------------------

function AuthLoading() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: "16px",
        background: "#f7f6f2",
        color: "#263a30",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          width: "34px",
          height: "34px",
          border: "3px solid rgba(38,58,48,0.12)",
          borderTop: "3px solid #d97757",
          borderRadius: "50%",
          animation: "op-auth-spin 0.8s linear infinite",
        }}
      />

      <p
        style={{
          margin: 0,
          fontSize: "13px",
          color: "#858d84",
          letterSpacing: "0.5px",
        }}
      >
        Restoring your session...
      </p>

      <style>
        {`
          @keyframes op-auth-spin {
            to {
              transform: rotate(360deg);
            }
          }
        `}
      </style>
    </div>
  );
}

// ---------------------------------------------
// PROTECTED APPLICATION ROUTES
// ---------------------------------------------

function ProtectedApp() {
  const {
    isLoggedIn,
    isCheckingAuth,
  } = useContext(AuthContext);

  if (isCheckingAuth) {
    return <AuthLoading />;
  }

  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="op-app-shell">
      <Navbar />

      <main className="op-main-content">
        <Routes>
          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          <Route
            path="/about-us"
            element={<AboutUs />}
          />

          <Route
            path="/profile"
            element={<Profile />}
          />

          <Route
            path="/workspace-user"
            element={<WorkspaceUser />}
          />

          <Route
            path="/workspace-user/:WSname"
            element={<WorkspaceDetails />}
          />

          <Route
            path="*"
            element={
              <Navigate to="/dashboard" replace />
            }
          />
        </Routes>
      </main>
    </div>
  );
}

// ---------------------------------------------
// PUBLIC AND AUTHENTICATION ROUTES
// ---------------------------------------------

function AppContent() {
  const {
    isLoggedIn,
    isCheckingAuth,
  } = useContext(AuthContext);

  return (
    <Routes>
      {/* Public home page */}
      <Route
        path="/"
        element={<Home />}
      />

      {/* Login */}
      <Route
        path="/login"
        element={
          isCheckingAuth ? (
            <AuthLoading />
          ) : isLoggedIn ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <LoginForm />
          )
        }
      />

      {/* Signup */}
      <Route
        path="/signup"
        element={
          isCheckingAuth ? (
            <AuthLoading />
          ) : isLoggedIn ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <SignupForm />
          )
        }
      />

      {/* 
        Workspace invitation page.

        Public route so that the invitation email link
        can open this page without being redirected
        immediately to the login page.

        Accept/Reject operations still require
        authenticated backend requests.
      */}
      <Route
        path="/invitations"
        element={<Invitations />}
      />

      {/* Protected application routes */}
      <Route
        path="/*"
        element={<ProtectedApp />}
      />
    </Routes>
  );
}

// ---------------------------------------------
// MAIN APP
// ---------------------------------------------

function App() {
  return (
    <BrowserRouter>
      {/*
        Keep this observer outside Routes so it remains
        mounted while navigating between application routes.
      */}
      <WorkspaceRouteLockObserver />

      <AppContent />
    </BrowserRouter>
  );
}

export default App;
