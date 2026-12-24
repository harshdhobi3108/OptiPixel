
const jwt = require("jsonwebtoken");
const { StatusCodes } = require("http-status-codes");

module.exports = (req, res, next) => {
  try {
    // ---------------------------------------------
    // READ AUTHENTICATION TOKEN
    // ---------------------------------------------

    const authorizationHeader = req.headers.authorization;

    const cookieToken = req.cookies?.accessToken;

    let token = cookieToken || null;

    // Fallback to Authorization Bearer token.
    if (
      !token &&
      authorizationHeader &&
      authorizationHeader.startsWith("Bearer ")
    ) {
      token = authorizationHeader.slice(7).trim();
    }

    // ---------------------------------------------
    // AUTHENTICATION DEBUG LOGS
    // Never log the actual token.
    // ---------------------------------------------

    console.log("AUTH DEBUG:", {
      url: req.originalUrl,
      method: req.method,
      authorizationHeaderPresent: Boolean(
        authorizationHeader
      ),
      bearerTokenPresent: Boolean(
        authorizationHeader?.startsWith("Bearer ")
      ),
      accessTokenCookiePresent: Boolean(cookieToken),
      tokenFound: Boolean(token),
    });

    // ---------------------------------------------
    // TOKEN REQUIRED
    // ---------------------------------------------

    if (!token) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "Authentication required. Please login.",
      });
    }

    // ---------------------------------------------
    // JWT SECRET VALIDATION
    // ---------------------------------------------

    if (!process.env.ACCESS_TOKEN_SECRET) {
      console.error(
        "Authentication error: ACCESS_TOKEN_SECRET is missing."
      );

      return res.status(
        StatusCodes.INTERNAL_SERVER_ERROR
      ).json({
        success: false,
        message: "Server authentication configuration error.",
      });
    }

    // ---------------------------------------------
    // VERIFY JWT
    // ---------------------------------------------

    jwt.verify(
      token,
      process.env.ACCESS_TOKEN_SECRET,
      (error, decodedUser) => {
        if (error) {
          console.error("JWT verification failed:", {
            name: error.name,
            message: error.message,
          });

          const message =
            error.name === "TokenExpiredError"
              ? "Session expired. Please login again."
              : "Invalid authentication token. Please login again.";

          return res.status(StatusCodes.UNAUTHORIZED).json({
            success: false,
            message,
          });
        }

        // -----------------------------------------
        // ATTACH AUTHENTICATED USER
        // -----------------------------------------

        if (
          !decodedUser ||
          (!decodedUser.id && !decodedUser._id)
        ) {
          console.error(
            "JWT does not contain a valid user ID."
          );

          return res.status(StatusCodes.UNAUTHORIZED).json({
            success: false,
            message: "Invalid authentication token.",
          });
        }

        req.user = decodedUser;

        console.log("AUTH SUCCESS:", {
          url: req.originalUrl,
          userIdPresent: Boolean(
            decodedUser.id || decodedUser._id
          ),
        });

        return next();
      }
    );
  } catch (error) {
    console.error(
      "Authentication middleware error:",
      error.message
    );

    return res.status(
      StatusCodes.INTERNAL_SERVER_ERROR
    ).json({
      success: false,
      message: "Authentication failed due to a server error.",
    });
  }
};
