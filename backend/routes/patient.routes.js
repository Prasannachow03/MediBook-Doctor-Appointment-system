/**
 * Patient Routes — /api/patients
 */

const express = require("express");
const router = express.Router();
const { authenticate } = require("../middleware/auth.middleware");
const { asyncHandler, ApiResponse, AppError } = require("../utils/apiResponse");
const { query } = require("../config/db");

/**
 * GET /api/patients/notifications
 */
router.get(
  "/notifications",
  authenticate,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [req.user.id, parseInt(limit), parseInt(offset)]
    );
    const count = await query(
      "SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = FALSE",
      [req.user.id]
    );

    res.json(
      ApiResponse.success(
        { notifications: result.rows, unreadCount: parseInt(count.rows[0].count) },
        "Notifications fetched"
      )
    );
  })
);

/**
 * PATCH /api/patients/notifications/read-all
 */
router.patch(
  "/notifications/read-all",
  authenticate,
  asyncHandler(async (req, res) => {
    await query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1", [req.user.id]);
    res.json(ApiResponse.success(null, "All notifications marked as read"));
  })
);

/**
 * PUT /api/patients/profile
 */
router.put(
  "/profile",
  authenticate,
  asyncHandler(async (req, res) => {
    const { firstName, lastName, phone, gender, dateOfBirth } = req.body;

    const result = await query(
      `UPDATE users SET
         first_name = COALESCE($1, first_name),
         last_name = COALESCE($2, last_name),
         phone = COALESCE($3, phone),
         gender = COALESCE($4::gender_type, gender),
         date_of_birth = COALESCE($5, date_of_birth),
         updated_at = NOW()
       WHERE id = $6
       RETURNING id, email, first_name, last_name, phone, gender, date_of_birth, profile_image_url`,
      [firstName, lastName, phone, gender, dateOfBirth, req.user.id]
    );

    res.json(ApiResponse.success(result.rows[0], "Profile updated"));
  })
);

module.exports = router;
