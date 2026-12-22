
const jwt = require("jsonwebtoken");
const { StatusCodes } = require("http-status-codes");

module.exports = (req, res, next) => {
  try {
    const token = req.cookies?.accessToken;

    if (!token) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required. Please login.",
      });
    }

    if (!process.env.ACCESS_TOKEN_SECRET) {
      console.error("ACCESS_TOKEN_SECRET is missing");
      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: "Server authentication configuration error",
      });
    }

    jwt.verify(
      token,
      process.env.ACCESS_TOKEN_SECRET,
      (error, decodedUser) => {
        if (error) {
          const message =
            error.name === "TokenExpiredError"
              ? "Session expired. Please login again."
              : "Invalid authentication token. Please login again.";

          return res.status(StatusCodes.UNAUTHORIZED).json({
            success: false,
            message,
          });
        }

        req.user = decodedUser;
        next();
      }
    );
  } catch (error) {
    console.error("Authentication middleware error:", error.message);

    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Authentication failed due to a server error",
    });
  }
};
