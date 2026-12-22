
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

function ProtectedApp() {
  const { isLoggedIn } = useContext(AuthContext);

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
          <Route path="/workspace-user" element={<WorkspaceUser />} />
          <Route
            path="/workspace-user/:WSname"
            element={<WorkspaceDetails />}
          />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function AppContent() {
  const { isLoggedIn } = useContext(AuthContext);

  return (
    <Routes>
      {/* Public website */}
      <Route path="/" element={<Home />} />

      {/* Authentication pages */}
      <Route
        path="/login"
        element={isLoggedIn ? <Navigate to="/dashboard" replace /> : <LoginForm />}
      />
      <Route
        path="/signup"
        element={isLoggedIn ? <Navigate to="/dashboard" replace /> : <SignupForm />}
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
