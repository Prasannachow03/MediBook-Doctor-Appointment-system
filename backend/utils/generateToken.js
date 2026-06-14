/**
 * JWT Token Utilities
 * Generates access tokens and refresh tokens
 */

const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const { query } = require("../config/db");

/**
 * Generate a short-lived access token
 */
function generateAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.first_name,
      lastName: user.last_name,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m" }
  );
}

/**
 * Generate a long-lived refresh token and persist it to DB
 */
async function generateRefreshToken(userId) {
  const token = uuidv4() + "-" + uuidv4(); // UUID-based refresh token
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)`,
    [userId, token, expiresAt]
  );

  return { token, expiresAt };
}

/**
 * Verify a refresh token from DB (checks not revoked, not expired)
 */
async function verifyRefreshToken(token) {
  const result = await query(
    `SELECT rt.*, u.id as user_id, u.email, u.role, u.first_name, u.last_name, u.is_active
     FROM refresh_tokens rt
     JOIN users u ON rt.user_id = u.id
     WHERE rt.token = $1 AND rt.is_revoked = FALSE AND rt.expires_at > NOW()`,
    [token]
  );
  return result.rows[0] || null;
}

/**
 * Revoke a specific refresh token
 */
async function revokeRefreshToken(token) {
  await query(`UPDATE refresh_tokens SET is_revoked = TRUE WHERE token = $1`, [token]);
}

/**
 * Revoke all refresh tokens for a user (logout from all devices)
 */
async function revokeAllUserTokens(userId) {
  await query(
    `UPDATE refresh_tokens SET is_revoked = TRUE WHERE user_id = $1`,
    [userId]
  );
}

/**
 * Clean up expired refresh tokens (run as a scheduled job)
 */
async function cleanExpiredTokens() {
  const result = await query(
    `DELETE FROM refresh_tokens WHERE expires_at < NOW() OR is_revoked = TRUE`
  );
  return result.rowCount;
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  cleanExpiredTokens,
};
