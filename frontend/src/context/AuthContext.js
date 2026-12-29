
import React, {
  useState,
  createContext,
  useEffect,
} from "react";
import axios from "axios";

const AuthContext = createContext({
  isLoggedIn: null,
  isCheckingAuth: true,
  setIsLoggedIn: () => {},
  handleLogout: () => {},
});

// ---------------------------------------------
// API CONFIGURATION
// ---------------------------------------------

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

function AuthContextProvider({ children }) {
  const [isLoggedIn, setIsLoggedIn] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Check existing login session when application loads.
  useEffect(() => {
    let isMounted = true;

    const verifyUser = async () => {
      try {
        const response = await axios.get(
          `${API_URL}/checkAuth`,
          {
            withCredentials: true,
          }
        );

        if (!isMounted) return;

        setIsLoggedIn(response.data?.success === true);
      } catch (error) {
        if (!isMounted) return;

        setIsLoggedIn(false);

        if (error.response?.status !== 401) {
          console.error(
            "Authentication verification failed:",
            error.response?.data?.message || error.message
          );
        }
      } finally {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    };

    verifyUser();

    return () => {
      isMounted = false;
    };
  }, []);

  // Update frontend authentication state after logout.
  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    setIsLoggedIn(false);
  };

  const value = {
    isLoggedIn,
    isCheckingAuth,
    setIsLoggedIn,
    handleLogout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export { AuthContext, AuthContextProvider };
