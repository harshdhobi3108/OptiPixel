
import React, { createContext, useEffect, useState } from "react";
import axios from "axios";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const initialState = {
  firstName: "",
  lastName: "",
  email: "",
  username: "",
};

const UserContext = createContext(initialState);

const UserProvider = ({ children }) => {
  const [user, setUser] = useState(initialState);

  const updateFirstName = (newFirstName) =>
    setUser((prevUser) => ({ ...prevUser, firstName: newFirstName }));

  const updateLastName = (newLastName) =>
    setUser((prevUser) => ({ ...prevUser, lastName: newLastName }));

  const updateUsername = (newUsername) =>
    setUser((prevUser) => ({ ...prevUser, username: newUsername }));

  const updateEmail = (newEmail) =>
    setUser((prevUser) => ({ ...prevUser, email: newEmail }));

  const updateWorkspaces = (newWorkspaces) =>
    setUser((prevUser) => ({ ...prevUser, workspaces: newWorkspaces }));

  const updateImages = (newImages) =>
    setUser((prevUser) => ({ ...prevUser, images: newImages }));

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await axios.get(`${API_URL}/user`, {
          withCredentials: true,
        });

        setUser(response.data.data);
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };

    fetchUser();
  }, []);

  return (
    <UserContext.Provider
      value={{
        user,
        setUser,
        updateFirstName,
        updateLastName,
        updateEmail,
        updateUsername,
        updateWorkspaces,
        updateImages,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export { UserProvider, UserContext };
