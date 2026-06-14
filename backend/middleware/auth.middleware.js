/**
 * Authentication & Authorization Middleware
 */

const jwt = require("jsonwebtoken");
const { ApiResponse, AppError } = require("../utils/apiResponse");
const { query } = require("../config/db");

/**
 * Verify JWT access token and attach user to request
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json(ApiResponse.error("Authentication required. Please log in.", 401));
    }

    const token = authHeader.split(" ")[1];

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return res
          .status(401)
          .json(ApiResponse.error("Token expired. Please refresh your token.", 401));
      }
      return res
        .status(401)
        .json(ApiResponse.error("Invalid authentication token.", 401));
    }

    // Verify user still exists and is active
    const result = await query(
      `SELECT id, email, role, first_name, last_name, is_active FROM users WHERE id = $1`,
      [decoded.id]
    );

    if (!result.rows[0]) {
      return res.status(401).json(ApiResponse.error("User no longer exists.", 401));
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res
        .status(403)
        .json(ApiResponse.error("Account is suspended. Contact support.", 403));
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Optional authentication — attaches user if token present but doesn't block
 */
const optionalAuthenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    req.user = null;
    return next();
  }
  return authenticate(req, res, next);
};

/**
 * Role-based access control middleware factory
 * @param {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json(ApiResponse.error("Authentication required.", 401));
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json(
        ApiResponse.error(
          `Access denied. Required role: ${roles.join(" or ")}. Your role: ${req.user.role}`,
          403
        )
      );
    }
    next();
  };
};

/**
 * Ensure the authenticated user is accessing their own resource
 * or is an admin
 */
const authorizeOwnerOrAdmin = (paramName = "id") => {
  return (req, res, next) => {
    const resourceId = req.params[paramName];

    if (req.user.role === "admin" || req.user.id === resourceId) {
      return next();
    }

    return res
      .status(403)
      .json(ApiResponse.error("You can only access your own resources.", 403));
  };
};

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize,
  authorizeOwnerOrAdmin,
};
