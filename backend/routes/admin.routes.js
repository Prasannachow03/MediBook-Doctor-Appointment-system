/**
 * Admin Routes — /api/admin
 */

const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { asyncHandler, ApiResponse, AppError } = require("../utils/apiResponse");
const { query } = require("../config/db");

// All admin routes require auth + admin role
router.use(authenticate, authorize("admin"));

/**
 * GET /api/admin/analytics
 * Dashboard analytics data
 */
router.get(
  "/analytics",
  asyncHandler(async (req, res) => {
    const { period = "30" } = req.query; // days

    const [overview, appointmentsByStatus, revenueByDay, topDoctors, newUsersCount] =
      await Promise.all([
        // Overview stats
        query(`
          SELECT
            (SELECT COUNT(*) FROM users WHERE role = 'patient' AND is_active = TRUE) AS total_patients,
            (SELECT COUNT(*) FROM doctors WHERE status = 'approved') AS total_doctors,
            (SELECT COUNT(*) FROM appointments) AS total_appointments,
            (SELECT COUNT(*) FROM appointments WHERE status = 'pending') AS pending_appointments,
            (SELECT COALESCE(SUM(consultation_fee), 0) FROM appointments WHERE status = 'completed') AS total_revenue,
            (SELECT COUNT(*) FROM doctors WHERE status = 'pending') AS pending_doctor_approvals,
            (SELECT COUNT(*) FROM appointments WHERE appointment_date = CURRENT_DATE) AS today_appointments
        `),

        // Appointments by status
        query(`
          SELECT status, COUNT(*) AS count
          FROM appointments
          WHERE created_at >= NOW() - INTERVAL '${parseInt(period)} days'
          GROUP BY status
          ORDER BY count DESC
        `),

        // Revenue per day (last N days)
        query(`
          SELECT 
            appointment_date::text AS date,
            COUNT(*) AS appointments,
            COALESCE(SUM(consultation_fee) FILTER (WHERE status = 'completed'), 0) AS revenue
          FROM appointments
          WHERE appointment_date >= CURRENT_DATE - INTERVAL '${parseInt(period)} days'
          GROUP BY appointment_date
          ORDER BY appointment_date ASC
        `),

        // Top doctors by rating & appointments
        query(`
          SELECT 
            d.id, d.average_rating, d.total_reviews, d.total_appointments, d.consultation_fee,
            u.first_name || ' ' || u.last_name AS name,
            u.profile_image_url,
            s.name AS specialization
          FROM doctors d
          JOIN users u ON d.user_id = u.id
          LEFT JOIN specializations s ON d.specialization_id = s.id
          WHERE d.status = 'approved'
          ORDER BY d.total_appointments DESC, d.average_rating DESC
          LIMIT 5
        `),

        // New registrations per day
        query(`
          SELECT 
            DATE(created_at)::text AS date,
            role,
            COUNT(*) AS count
          FROM users
          WHERE created_at >= NOW() - INTERVAL '${parseInt(period)} days'
          GROUP BY DATE(created_at), role
          ORDER BY date ASC
        `),
      ]);

    res.json(
      ApiResponse.success(
        {
          overview: overview.rows[0],
          appointmentsByStatus: appointmentsByStatus.rows,
          revenueByDay: revenueByDay.rows,
          topDoctors: topDoctors.rows,
          newUsers: newUsersCount.rows,
        },
        "Analytics fetched"
      )
    );
  })
);

/**
 * GET /api/admin/users
 * List all users with pagination & filters
 */
router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const { role, search, page = 1, limit = 20, isActive } = req.query;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (role) { conditions.push(`role = $${paramIdx++}`); params.push(role); }
    if (isActive !== undefined) { conditions.push(`is_active = $${paramIdx++}`); params.push(isActive === "true"); }
    if (search) {
      conditions.push(
        `(email ILIKE $${paramIdx} OR first_name ILIKE $${paramIdx} OR last_name ILIKE $${paramIdx})`
      );
      params.push(`%${search}%`);
      paramIdx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const count = await query(`SELECT COUNT(*) FROM users ${where}`, params);
    const result = await query(
      `SELECT id, email, first_name, last_name, role, phone, is_active, is_email_verified, last_login, created_at
       FROM users ${where}
       ORDER BY created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    res.json(
      ApiResponse.paginated(
        result.rows,
        { total: parseInt(count.rows[0].count), page: parseInt(page), limit: parseInt(limit) },
        "Users fetched"
      )
    );
  })
);

/**
 * PATCH /api/admin/users/:id/status
 * Toggle user active status
 */
router.patch(
  "/users/:id/status",
  asyncHandler(async (req, res) => {
    const { isActive } = req.body;
    const result = await query(
      "UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, email, is_active",
      [isActive, req.params.id]
    );
    if (!result.rows[0]) throw new AppError("User not found", 404);
    res.json(ApiResponse.success(result.rows[0], `User ${isActive ? "activated" : "suspended"}`));
  })
);

/**
 * GET /api/admin/doctors/pending
 * List doctors awaiting approval
 */
router.get(
  "/doctors/pending",
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT d.*, u.first_name, u.last_name, u.email, u.phone, u.profile_image_url,
              s.name AS specialization
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN specializations s ON d.specialization_id = s.id
       WHERE d.status = 'pending'
       ORDER BY d.created_at ASC`
    );
    res.json(ApiResponse.success(result.rows, "Pending doctors fetched"));
  })
);

/**
 * PATCH /api/admin/doctors/:id/approve
 * Approve or reject a doctor
 */
router.patch(
  "/doctors/:id/approve",
  asyncHandler(async (req, res) => {
    const { status, adminNotes } = req.body; // 'approved' | 'rejected'
    if (!["approved", "rejected", "suspended"].includes(status)) {
      throw new AppError("Status must be approved, rejected, or suspended", 400);
    }

    const result = await query(
      `UPDATE doctors SET status = $1, admin_notes = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, adminNotes, req.params.id]
    );

    if (!result.rows[0]) throw new AppError("Doctor not found", 404);

    // Notify the doctor via socket
    const io = req.app.get("io");
    const doctorUserResult = await query(
      "SELECT user_id FROM doctors WHERE id = $1",
      [req.params.id]
    );
    if (io && doctorUserResult.rows[0]) {
      io.to(`user:${doctorUserResult.rows[0].user_id}`).emit("doctor:status_changed", {
        status,
        message: `Your doctor profile has been ${status}`,
      });
    }

    // Create notification in DB
    if (doctorUserResult.rows[0]) {
      await query(
        `INSERT INTO notifications (user_id, title, message, type, related_id)
         VALUES ($1, $2, $3, 'doctor_status', $4)`,
        [
          doctorUserResult.rows[0].user_id,
          `Profile ${status.charAt(0).toUpperCase() + status.slice(1)}`,
          `Your doctor profile has been ${status}.${adminNotes ? " Note: " + adminNotes : ""}`,
          req.params.id,
        ]
      );
    }

    res.json(ApiResponse.success(result.rows[0], `Doctor ${status} successfully`));
  })
);

/**
 * GET /api/admin/appointments
 * View all appointments with filters
 */
router.get(
  "/appointments",
  asyncHandler(async (req, res) => {
    const { status, date, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (status) { conditions.push(`a.status = $${paramIdx++}`); params.push(status); }
    if (date) { conditions.push(`a.appointment_date = $${paramIdx++}`); params.push(date); }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const count = await query(`SELECT COUNT(*) FROM appointments a ${where}`, params);
    const result = await query(
      `SELECT a.*,
         pu.first_name || ' ' || pu.last_name AS patient_name, pu.email AS patient_email,
         du.first_name || ' ' || du.last_name AS doctor_name,
         s.name AS specialization
       FROM appointments a
       JOIN users pu ON a.patient_id = pu.id
       JOIN doctors d ON a.doctor_id = d.id
       JOIN users du ON d.user_id = du.id
       LEFT JOIN specializations s ON d.specialization_id = s.id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    res.json(
      ApiResponse.paginated(
        result.rows,
        { total: parseInt(count.rows[0].count), page: parseInt(page), limit: parseInt(limit) },
        "Appointments fetched"
      )
    );
  })
);

module.exports = router;
/**
 * POST /api/admin/add-doctor
 * Admin adds a doctor directly with full profile and availability
 */
router.post(
  "/add-doctor",
  asyncHandler(async (req, res) => {
    const bcrypt = require("bcrypt");
    const {
      firstName, lastName, email, employeeId,
      specializationId, qualification, experienceYears,
      consultationFee, bio, clinicName, clinicAddress,
      city, state, workStartTime, workEndTime, workDays,
    } = req.body;

    if (!firstName || !lastName || !email || !employeeId || !specializationId || !consultationFee || !qualification) {
      throw new AppError("Missing required fields", 400);
    }

    // Check email not already used
    const existing = await query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rows[0]) throw new AppError("Email already registered", 409);

    // Default password: Doctor@123
    const passwordHash = await bcrypt.hash("Doctor@123", 10);

    // Create user
    const userResult = await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role, is_active, is_email_verified)
       VALUES ($1, $2, $3, $4, 'doctor', TRUE, TRUE)
       RETURNING id, email, first_name, last_name, role`,
      [email.toLowerCase(), passwordHash, firstName, lastName]
    );
    const user = userResult.rows[0];

    // Create doctor profile (approved immediately by admin)
    const doctorResult = await query(
      `INSERT INTO doctors (
         user_id, specialization_id, license_number, qualification,
         experience_years, bio, consultation_fee, clinic_name,
         clinic_address, city, state, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'approved')
       RETURNING id`,
      [
        user.id, specializationId, employeeId, qualification,
        parseInt(experienceYears) || 0, bio || "",
        parseFloat(consultationFee), clinicName || "",
        clinicAddress || "", city || "", state || "",
      ]
    );
    const doctorId = doctorResult.rows[0].id;

    // Set availability for selected days
    for (const day of (workDays || [1,2,3,4,5])) {
      await query(
        `INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes)
         VALUES ($1, $2, $3, $4, 30)
         ON CONFLICT (doctor_id, day_of_week, start_time) DO NOTHING`,
        [doctorId, day, workStartTime || "09:00", workEndTime || "17:00"]
      );
    }

    res.status(201).json(ApiResponse.success(
      { userId: user.id, doctorId },
      `Dr. ${firstName} ${lastName} added successfully`
    ));
  })
);

// ============================================================
// Patient Routes — /api/patients
// ============================================================
const patientRouter = express.Router();

patientRouter.get(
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

patientRouter.patch(
  "/notifications/read-all",
  authenticate,
  asyncHandler(async (req, res) => {
    await query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1", [req.user.id]);
    res.json(ApiResponse.success(null, "All notifications marked as read"));
  })
);

module.exports.patientRouter = patientRouter;
