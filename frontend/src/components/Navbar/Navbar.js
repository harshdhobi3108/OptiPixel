
import React, { useContext, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import axios from "axios";

import "./Navbar.css";

import HomeIcon from "@mui/icons-material/Home";
import BadgeIcon from "@mui/icons-material/Badge";
import PersonIcon from "@mui/icons-material/Person";
import InfoIcon from "@mui/icons-material/Info";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";

import { AuthContext } from "../../context/AuthContext";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const navigationItems = [
  {
    number: "01",
    name: "Overview",
    originalName: "Dashboard",
    path: "/dashboard",
    icon: <HomeIcon />,
    end: true,
  },
  {
    number: "02",
    name: "Your projects",
    originalName: "Workspaces",
    path: "/workspace-user",
    icon: <BadgeIcon />,
  },
  {
    number: "03",
    name: "Personal space",
    originalName: "Profile",
    path: "/profile",
    icon: <PersonIcon />,
  },
  {
    number: "04",
    name: "The studio",
    originalName: "About OptiPixel",
    path: "/about-us",
    icon: <InfoIcon />,
  },
];

const Navbar = () => {
  const navigate = useNavigate();
  const { handleLogout } = useContext(AuthContext);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 768px)").matches
  );

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((previous) => !previous);
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 768px)");

    const handleResize = (event) => {
      setIsMobile(event.matches);

      if (!event.matches) {
        setIsMobileMenuOpen(false);
      }
    };

    setIsMobile(mediaQuery.matches);

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleResize);
    } else {
      mediaQuery.addListener(handleResize);
    }

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleResize);
      } else {
        mediaQuery.removeListener(handleResize);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeMobileMenu();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isMobile || !isMobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobile, isMobileMenuOpen]);

  // LOGOUT
  const handleActualLogout = async () => {
    if (isLoggingOut) return;

    const confirmed = window.confirm(
      "Are you sure you want to logout?"
    );

    if (!confirmed) return;

    try {
      setIsLoggingOut(true);

      // Call the deployed backend logout endpoint.
      // The user routes are mounted at /user.
      await axios.post(
        `${API_URL}/user/logout`,
        {},
        {
          withCredentials: true,
        }
      );

      closeMobileMenu();

      // Clear frontend authentication state.
      handleLogout();

      // Redirect to login.
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", {
        message: error.message,
        status: error.response?.status,
        response: error.response?.data,
      });

      window.alert(
        error.response?.data?.message ||
        "Unable to logout. Please try again."
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <>
      <header className="op-mobile-header">
        <NavLink
          to="/dashboard"
          className="op-mobile-brand"
          onClick={closeMobileMenu}
          aria-label="OptiPixel dashboard"
        >
          <span className="op-brand-symbol">O</span>

          <span className="op-mobile-brand-name">
            OPTIPIXEL<span>.</span>
          </span>
        </NavLink>

        <button
          type="button"
          className="op-mobile-menu-button"
          onClick={toggleMobileMenu}
          aria-label={
            isMobileMenuOpen ? "Close navigation" : "Open navigation"
          }
          aria-expanded={isMobileMenuOpen}
          aria-controls="optipixel-sidebar"
        >
          {isMobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </header>

      {isMobile && isMobileMenuOpen && (
        <button
          type="button"
          className="op-sidebar-backdrop"
          onClick={closeMobileMenu}
          aria-label="Close navigation menu"
        />
      )}

      <aside
        id="optipixel-sidebar"
        className={`op-sidebar ${
          isMobileMenuOpen ? "op-sidebar-open" : ""
        }`}
        aria-label="Main navigation"
        aria-hidden={isMobile && !isMobileMenuOpen}
      >
        <div className="op-sidebar-brand">
          <NavLink
            to="/dashboard"
            className="op-sidebar-brand-link"
            onClick={closeMobileMenu}
            aria-label="OptiPixel dashboard"
          >
            <span className="op-brand-symbol">O</span>

            <span className="op-brand-wordmark">
              OPTIPIXEL<span>.</span>
            </span>
          </NavLink>

          <button
            type="button"
            className="op-sidebar-close"
            onClick={closeMobileMenu}
            aria-label="Close navigation"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="op-sidebar-intro">
          <span className="op-sidebar-eyebrow">
            YOUR CREATIVE SPACE
          </span>

          <p>
            Ideas into
            <br />
            <span>something real.</span>
          </p>
        </div>

        <nav className="op-sidebar-navigation">
          <div className="op-nav-heading">
            <span>EXPLORE</span>
            <span className="op-nav-heading-line" />
          </div>

          <ul className="op-nav-list">
            {navigationItems.map((item) => (
              <li key={item.path} className="op-nav-item">
                <NavLink
                  to={item.path}
                  end={item.end}
                  onClick={closeMobileMenu}
                  className={({ isActive }) =>
                    `op-nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <span className="op-nav-number">
                    {item.number}
                  </span>

                  <span className="op-nav-icon">
                    {item.icon}
                  </span>

                  <span className="op-nav-label">
                    <span className="op-nav-main-label">
                      {item.name}
                    </span>

                    <span className="op-nav-sub-label">
                      {item.originalName}
                    </span>
                  </span>

                  <ArrowOutwardIcon className="op-nav-arrow" />
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="op-sidebar-bottom">
          <div className="op-sidebar-note">
            <span className="op-sidebar-note-mark">✳</span>

            <p>
              Make room
              <br />
              for good ideas.
            </p>
          </div>

          <button
            type="button"
            className="op-logout-button"
            onClick={handleActualLogout}
            disabled={isLoggingOut}
          >
            <span className="op-logout-icon">
              <LogoutIcon />
            </span>

            <span>
              {isLoggingOut ? "Signing out..." : "Sign out"}
            </span>
          </button>

          <div className="op-sidebar-footer">
            <span>INDEPENDENTLY CREATIVE</span>
            <span>SGP · III</span>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Navbar;
