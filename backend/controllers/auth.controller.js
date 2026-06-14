const { body, validationResult } = require("express-validator");
const { ApiResponse, asyncHandler, AppError } = require("../utils/apiResponse");
const authService = require("../services/auth.service");

const registerValidation = [
  body("firstName").trim().notEmpty().withMessage("First name is required"),
  body("lastName").trim().notEmpty().withMessage("Last name is required"),
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
    .withMessage("Password must include uppercase, lowercase, number, and special character"),
  body("role")
    .optional()
    .isIn(["patient", "doctor"])
    .withMessage("Role must be patient or doctor"),
  // Phone validation removed — accept any format or empty
];

const loginValidation = [
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password").notEmpty().withMessage("Password is required"),
];

const register = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.log("Validation errors:", errors.array()); // helps debug
    return res.status(400).json(ApiResponse.error("Validation failed", 400, errors.array()));
  }

  const { firstName, lastName, email, password, phone, role, gender, dateOfBirth } = req.body;

  const result = await authService.registerUser({
    firstName,
    lastName,
    email,
    password,
    phone: phone || null,
    role: role || "patient",
    gender: gender || null,
    dateOfBirth: dateOfBirth || null,
  });

  res.status(201).json(
    ApiResponse.success(
      {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: result.refreshExpiresAt,
      },
      "Registration successful! Welcome to MediBook."
    )
  );
});

const login = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json(ApiResponse.error("Validation failed", 400, errors.array()));
  }

  const { email, password } = req.body;
  const result = await authService.loginUser({ email, password });

  res.json(
    ApiResponse.success(
      {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: result.refreshExpiresAt,
      },
      "Login successful! Welcome back."
    )
  );
});

const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;
  if (!token) return res.status(400).json(ApiResponse.error("Refresh token is required", 400));
  const result = await authService.refreshAccessToken(token);
  res.json(ApiResponse.success({ accessToken: result.accessToken, refreshToken: result.refreshToken, user: result.user }, "Token refreshed"));
});

const logout = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;
  await authService.logoutUser(token);
  res.json(ApiResponse.success(null, "Logged out successfully"));
});

const getMe = asyncHandler(async (req, res) => {
  const { query } = require("../config/db");
  const result = await query(
    `SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.role,
            u.gender, u.date_of_birth, u.profile_image_url, u.is_email_verified,
            u.last_login, u.created_at,
            d.id as doctor_profile_id, d.status as doctor_status,
            d.specialization_id, d.consultation_fee, d.average_rating,
            d.clinic_name, d.city
     FROM users u
     LEFT JOIN doctors d ON u.id = d.user_id
     WHERE u.id = $1`,
    [req.user.id]
  );
  const user = result.rows[0];
  if (!user) throw new AppError("User not found", 404);
  res.json(ApiResponse.success(user, "Profile fetched successfully"));
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword)
    return res.status(400).json(ApiResponse.error("Both current and new passwords required", 400));
  await authService.changePassword(req.user.id, currentPassword, newPassword);
  res.json(ApiResponse.success(null, "Password changed successfully."));
});

module.exports = {
  register,
  registerValidation,
  login,
  loginValidation,
  refreshToken,
  logout,
  getMe,
  changePassword,
};