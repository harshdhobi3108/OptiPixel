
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

function AuthContextProvider({ children }) {
  const [isLoggedIn, setIsLoggedIn] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Check existing login session when the application loads.
  useEffect(() => {
    let isMounted = true;

    const verifyUser = async () => {
      try {
        const response = await axios.get(
          "http://localhost:4000/checkAuth",
          {
            withCredentials: true,
          }
        );

        if (!isMounted) return;

        if (response.data?.success === true) {
          setIsLoggedIn(true);
        } else {
          setIsLoggedIn(false);
        }
      } catch (error) {
        if (!isMounted) return;

        // No valid cookie or session expired.
        setIsLoggedIn(false);

        if (error.response?.status !== 401) {
          console.error(
            "Authentication verification failed:",
            error.message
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
