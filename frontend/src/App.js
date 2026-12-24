
import React, { useContext } from "react";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import Navbar from "./components/Navbar/Navbar";
import Dashboard from "./components/Dashboard/Dashboard";
import AboutUs from "./components/About-us/aboutus";
import SignupForm from "./components/Authorization/SignupForm";
import LoginForm from "./components/Authorization/LoginForm";
import Profile from "./components/Profile/Profile";
import WorkspaceUser from "./components/Workspace/WorkspaceUser";
import WorkspaceDetails from "./components/Workspace/WorkspaceDetails";
import Home from "./components/Home/Home";

import { AuthContext } from "./context/AuthContext";

// Authentication loading screen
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
        background: "#111111",
        color: "#f4f0e8",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          width: "34px",
          height: "34px",
          border: "3px solid rgba(255,255,255,0.15)",
          borderTop: "3px solid #ff8a50",
          borderRadius: "50%",
          animation: "op-auth-spin 0.8s linear infinite",
        }}
      />

      <p
        style={{
          margin: 0,
          fontSize: "13px",
          color: "#aaa49a",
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

// Protected application routes
function ProtectedApp() {
  const { isLoggedIn, isCheckingAuth } = useContext(AuthContext);

  // Wait until backend authentication verification finishes.
  if (isCheckingAuth) {
    return <AuthLoading />;
  }

  // Redirect only after verification confirms user is logged out.
  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="op-app-shell">
      <Navbar />

      <main className="op-main-content">
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />

          <Route path="/about-us" element={<AboutUs />} />

          <Route path="/profile" element={<Profile />} />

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
            element={<Navigate to="/dashboard" replace />}
          />
        </Routes>
      </main>
    </div>
  );
}

// Public and authentication routes
function AppContent() {
  const { isLoggedIn, isCheckingAuth } = useContext(AuthContext);

  return (
    <Routes>
      {/* Public website */}
      <Route path="/" element={<Home />} />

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

      {/* Protected application */}
      <Route path="/*" element={<ProtectedApp />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
