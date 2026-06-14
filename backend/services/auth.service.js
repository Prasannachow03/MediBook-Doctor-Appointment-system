const bcrypt = require("bcrypt");
const { query } = require("../config/db");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
} = require("../utils/generateToken");
const { AppError } = require("../utils/apiResponse");

const BCRYPT_ROUNDS = 10;

async function registerUser({ firstName, lastName, email, password, phone, role = "patient", gender, dateOfBirth, specializationId }) {
  const existingUser = await query(
    "SELECT id FROM users WHERE email = $1",
    [email.toLowerCase()]
  );
  if (existingUser.rows.length > 0) {
    throw new AppError("Email already registered. Please log in.", 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const userResult = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name, phone, role, gender, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, email, first_name, last_name, role, phone, gender, is_active, created_at`,
    [email.toLowerCase(), passwordHash, firstName, lastName, phone || null, role, gender || null, dateOfBirth || null]
  );

  const user = userResult.rows[0];

  if (role === "doctor") {
    await query(
      `INSERT INTO doctors (user_id, specialization_id, license_number, qualification, consultation_fee, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')`,
      [
        user.id,
        specializationId || null,
        `TEMP-${user.id.substring(0, 8).toUpperCase()}`,
        "To be updated",
        0
      ]
    );
  }

  try {
    const { sendWelcomeEmail } = require("./email.service");
    sendWelcomeEmail(user).catch(() => {});
  } catch {}

  const accessToken = generateAccessToken(user);
  const { token: refreshToken, expiresAt: refreshExpiresAt } = await generateRefreshToken(user.id);

  return { user, accessToken, refreshToken, refreshExpiresAt };
}

async function loginUser({ email, password }) {
  const result = await query(
    `SELECT id, email, password_hash, first_name, last_name, role, is_active, is_email_verified
     FROM users WHERE email = $1`,
    [email.toLowerCase()]
  );

  const user = result.rows[0];
  const dummyHash = "$2b$10$invalidhashfortimingprotectionpurposesonly000000000000";
  const isValidPassword = await bcrypt.compare(password, user ? user.password_hash : dummyHash);

  if (!user || !isValidPassword) throw new AppError("Invalid email or password.", 401);
  if (!user.is_active) throw new AppError("Account suspended. Please contact support.", 403);

  await query("UPDATE users SET last_login = NOW() WHERE id = $1", [user.id]);

  const accessToken = generateAccessToken(user);
  const { token: refreshToken, expiresAt: refreshExpiresAt } = await generateRefreshToken(user.id);

  delete user.password_hash;
  return { user, accessToken, refreshToken, refreshExpiresAt };
}

async function refreshAccessToken(refreshToken) {
  const tokenData = await verifyRefreshToken(refreshToken);
  if (!tokenData) throw new AppError("Invalid or expired refresh token. Please log in again.", 401);
  if (!tokenData.is_active) {
    await revokeAllUserTokens(tokenData.user_id);
    throw new AppError("Account suspended.", 403);
  }

  await revokeRefreshToken(refreshToken);

  const user = {
    id: tokenData.user_id,
    email: tokenData.email,
    role: tokenData.role,
    first_name: tokenData.first_name,
    last_name: tokenData.last_name,
  };

  const accessToken = generateAccessToken(user);
  const { token: newRefreshToken, expiresAt } = await generateRefreshToken(user.id);
  return { user, accessToken, refreshToken: newRefreshToken, expiresAt };
}

async function logoutUser(refreshToken) {
  if (refreshToken) await revokeRefreshToken(refreshToken);
}

async function changePassword(userId, currentPassword, newPassword) {
  const result = await query("SELECT password_hash FROM users WHERE id = $1", [userId]);
  if (!result.rows[0]) throw new AppError("User not found.", 404);

  const isValid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
  if (!isValid) throw new AppError("Current password is incorrect.", 400);

  const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await query("UPDATE users SET password_hash = $1 WHERE id = $2", [newHash, userId]);
  await revokeAllUserTokens(userId);
}

module.exports = { registerUser, loginUser, refreshAccessToken, logoutUser, changePassword };