/**
 * Review Routes — /api/reviews
 */

const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { asyncHandler, ApiResponse, AppError } = require("../utils/apiResponse");
const { query } = require("../config/db");

/**
 * POST /api/reviews
 * Submit a review after a completed appointment
 */
router.post(
  "/",
  authenticate,
  authorize("patient"),
  asyncHandler(async (req, res) => {
    const { appointmentId, rating, comment, isAnonymous = false } = req.body;

    if (!appointmentId || !rating) {
      throw new AppError("appointmentId and rating are required", 400);
    }
    if (rating < 1 || rating > 5) {
      throw new AppError("Rating must be between 1 and 5", 400);
    }

    // Verify the appointment is completed and belongs to this patient
    const apptResult = await query(
      `SELECT a.doctor_id FROM appointments a
       WHERE a.id = $1 AND a.patient_id = $2 AND a.status = 'completed'`,
      [appointmentId, req.user.id]
    );

    if (!apptResult.rows[0]) {
      throw new AppError(
        "Appointment not found, not completed, or unauthorized",
        404
      );
    }

    // Check if review already exists
    const existing = await query(
      "SELECT id FROM reviews WHERE appointment_id = $1",
      [appointmentId]
    );
    if (existing.rows[0]) {
      throw new AppError("You have already reviewed this appointment", 409);
    }

    const result = await query(
      `INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment, is_anonymous)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [appointmentId, req.user.id, apptResult.rows[0].doctor_id, rating, comment, isAnonymous]
    );

    // Notify doctor
    const doctorUserResult = await query(
      "SELECT user_id FROM doctors WHERE id = $1",
      [apptResult.rows[0].doctor_id]
    );
    if (doctorUserResult.rows[0]) {
      await query(
        `INSERT INTO notifications (user_id, title, message, type, related_id)
         VALUES ($1, 'New Review', 'A patient has left you a review.', 'new_review', $2)`,
        [doctorUserResult.rows[0].user_id, result.rows[0].id]
      );

      const io = req.app.get("io");
      if (io) {
        io.to(`user:${doctorUserResult.rows[0].user_id}`).emit("review:new", {
          review: result.rows[0],
          message: "You received a new review!",
        });
      }
    }

    res.status(201).json(ApiResponse.success(result.rows[0], "Review submitted successfully"));
  })
);

/**
 * POST /api/reviews/:id/reply
 * Doctor replies to a review
 */
router.post(
  "/:id/reply",
  authenticate,
  authorize("doctor"),
  asyncHandler(async (req, res) => {
    const { reply } = req.body;
    if (!reply) throw new AppError("Reply text is required", 400);

    const doctorResult = await query(
      "SELECT id FROM doctors WHERE user_id = $1",
      [req.user.id]
    );
    if (!doctorResult.rows[0]) throw new AppError("Doctor profile not found", 404);

    const result = await query(
      `UPDATE reviews SET doctor_reply = $1, updated_at = NOW()
       WHERE id = $2 AND doctor_id = $3
       RETURNING *`,
      [reply, req.params.id, doctorResult.rows[0].id]
    );

    if (!result.rows[0]) throw new AppError("Review not found or unauthorized", 404);

    res.json(ApiResponse.success(result.rows[0], "Reply added successfully"));
  })
);

/**
 * DELETE /api/reviews/:id
 * Patient deletes their own review
 */
router.delete(
  "/:id",
  authenticate,
  authorize("patient"),
  asyncHandler(async (req, res) => {
    const result = await query(
      "DELETE FROM reviews WHERE id = $1 AND patient_id = $2 RETURNING id",
      [req.params.id, req.user.id]
    );

    if (!result.rows[0]) throw new AppError("Review not found or unauthorized", 404);

    res.json(ApiResponse.success(null, "Review deleted"));
  })
);

module.exports = router;
