/**
 * Doctor Routes — /api/doctors
 */

const express = require("express");
const router = express.Router();
const { authenticate, authorize, optionalAuthenticate } = require("../middleware/auth.middleware");
const { asyncHandler, ApiResponse, AppError } = require("../utils/apiResponse");
const { query } = require("../config/db");
const { getCache, setCache } = require("../config/redis");
const appointmentService = require("../services/appointment.service");
const { uploadProfileImage } = require("../config/cloudinary");

/**
 * GET /api/doctors
 * Search & filter doctors (public)
 */
router.get(
  "/",
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const {
      specialization, city, minRating, maxFee, minFee,
      search, sortBy = "average_rating", page = 1, limit = 12,
    } = req.query;

    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);
    const cacheKey = `doctors:search:${JSON.stringify(req.query)}`;

    // Try cache first
    const cached = await getCache(cacheKey);
    if (cached) {
      return res.json(ApiResponse.paginated(cached.rows, cached.pagination, "Doctors fetched from cache"));
    }

    const conditions = ["d.status = 'approved'", "u.is_active = TRUE"];
    const params = [];
    let paramIdx = 1;

    if (specialization) {
      conditions.push(`s.name ILIKE $${paramIdx++}`);
      params.push(`%${specialization}%`);
    }
    if (city) {
      conditions.push(`d.city ILIKE $${paramIdx++}`);
      params.push(`%${city}%`);
    }
    if (minRating) {
      conditions.push(`d.average_rating >= $${paramIdx++}`);
      params.push(parseFloat(minRating));
    }
    if (maxFee) {
      conditions.push(`d.consultation_fee <= $${paramIdx++}`);
      params.push(parseFloat(maxFee));
    }
    if (minFee) {
      conditions.push(`d.consultation_fee >= $${paramIdx++}`);
      params.push(parseFloat(minFee));
    }
    if (search) {
      conditions.push(
        `(u.first_name ILIKE $${paramIdx} OR u.last_name ILIKE $${paramIdx} OR d.clinic_name ILIKE $${paramIdx})`
      );
      params.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = conditions.join(" AND ");
    const orderByMap = {
      average_rating: "d.average_rating DESC",
      fee_asc: "d.consultation_fee ASC",
      fee_desc: "d.consultation_fee DESC",
      experience: "d.experience_years DESC",
      total_reviews: "d.total_reviews DESC",
    };
    const orderBy = orderByMap[sortBy] || "d.average_rating DESC";

    const countResult = await query(
      `SELECT COUNT(*) FROM doctors d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN specializations s ON d.specialization_id = s.id
       WHERE ${whereClause}`,
      params
    );

    const result = await query(
      `SELECT 
         d.id, d.experience_years, d.consultation_fee, d.average_rating,
         d.total_reviews, d.total_appointments, d.clinic_name, d.city, d.state,
         d.bio, d.languages_spoken, d.latitude, d.longitude,
         u.first_name, u.last_name, u.profile_image_url, u.email,
         s.name AS specialization, s.icon_name AS specialization_icon
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN specializations s ON d.specialization_id = s.id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, parseInt(limit), offset]
    );

    const total = parseInt(countResult.rows[0].count);
    const pagination = { total, page: parseInt(page), limit: parseInt(limit) };

    // Cache for 5 minutes
    await setCache(cacheKey, { rows: result.rows, pagination }, 300);

    res.json(ApiResponse.paginated(result.rows, pagination, "Doctors fetched successfully"));
  })
);

/**
 * GET /api/doctors/:id
 * Get doctor profile (public)
 */
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT 
         d.*, 
         u.first_name, u.last_name, u.email, u.profile_image_url, u.phone,
         s.name AS specialization, s.description AS specialization_desc, s.icon_name
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN specializations s ON d.specialization_id = s.id
       WHERE d.id = $1 AND d.status = 'approved'`,
      [req.params.id]
    );

    if (!result.rows[0]) throw new AppError("Doctor not found", 404);

    // Get their weekly availability
    const availability = await query(
      "SELECT * FROM doctor_availability WHERE doctor_id = $1 AND is_active = TRUE ORDER BY day_of_week",
      [req.params.id]
    );

    res.json(
      ApiResponse.success(
        { ...result.rows[0], availability: availability.rows },
        "Doctor profile fetched"
      )
    );
  })
);

/**
 * GET /api/doctors/:id/availability
 * Get available slots for a specific date (public, real-time)
 */
router.get(
  "/:id/availability",
  asyncHandler(async (req, res) => {
    const { date } = req.query;
    if (!date) throw new AppError("Date parameter is required", 400);

    // Validate date is not in the past
    if (new Date(date) < new Date(new Date().toDateString())) {
      throw new AppError("Cannot check availability for past dates", 400);
    }

    const slots = await appointmentService.getAvailableSlots(req.params.id, date);
    res.json(ApiResponse.success({ date, doctorId: req.params.id, slots }, "Slots fetched"));
  })
);

/**
 * PUT /api/doctors/profile
 * Doctor updates their own profile
 */
router.put(
  "/profile",
  authenticate,
  authorize("doctor"),
  asyncHandler(async (req, res) => {
    const {
      licenseNumber, qualification, experienceYears, bio,
      consultationFee, clinicName, clinicAddress, city, state,
      languagesSpoken, specializationId,
    } = req.body;

    const doctorResult = await query(
      "SELECT id FROM doctors WHERE user_id = $1",
      [req.user.id]
    );
    if (!doctorResult.rows[0]) throw new AppError("Doctor profile not found", 404);

    const updated = await query(
      `UPDATE doctors SET
         license_number = COALESCE($1, license_number),
         qualification = COALESCE($2, qualification),
         experience_years = COALESCE($3, experience_years),
         bio = COALESCE($4, bio),
         consultation_fee = COALESCE($5, consultation_fee),
         clinic_name = COALESCE($6, clinic_name),
         clinic_address = COALESCE($7, clinic_address),
         city = COALESCE($8, city),
         state = COALESCE($9, state),
         languages_spoken = COALESCE($10, languages_spoken),
         specialization_id = COALESCE($11, specialization_id),
         updated_at = NOW()
       WHERE user_id = $12
       RETURNING *`,
      [
        licenseNumber, qualification, experienceYears, bio, consultationFee,
        clinicName, clinicAddress, city, state,
        languagesSpoken ? JSON.parse(languagesSpoken) : null,
        specializationId, req.user.id,
      ]
    );

    res.json(ApiResponse.success(updated.rows[0], "Profile updated successfully"));
  })
);

/**
 * POST /api/doctors/availability
 * Set doctor availability schedule
 */
router.post(
  "/availability",
  authenticate,
  authorize("doctor"),
  asyncHandler(async (req, res) => {
    const { availability } = req.body; // array of {dayOfWeek, startTime, endTime, slotDuration}

    const doctorResult = await query(
      "SELECT id FROM doctors WHERE user_id = $1",
      [req.user.id]
    );
    if (!doctorResult.rows[0]) throw new AppError("Doctor profile not found", 404);

    const doctorId = doctorResult.rows[0].id;

    // Upsert availability
    for (const slot of availability) {
      await query(
        `INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (doctor_id, day_of_week, start_time)
         DO UPDATE SET end_time = $4, slot_duration_minutes = $5, is_active = $6`,
        [doctorId, slot.dayOfWeek, slot.startTime, slot.endTime, slot.slotDuration || 30, slot.isActive !== false]
      );
    }

    const updated = await query(
      "SELECT * FROM doctor_availability WHERE doctor_id = $1 ORDER BY day_of_week",
      [doctorId]
    );

    res.json(ApiResponse.success(updated.rows, "Availability updated"));
  })
);

/**
 * POST /api/doctors/upload-photo
 */
router.post(
  "/upload-photo",
  authenticate,
  authorize("doctor", "patient"),
  uploadProfileImage.single("photo"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError("No file uploaded", 400);

    await query(
      "UPDATE users SET profile_image_url = $1 WHERE id = $2",
      [req.file.path, req.user.id]
    );

    res.json(ApiResponse.success({ imageUrl: req.file.path }, "Photo uploaded"));
  })
);

/**
 * GET /api/doctors/:id/reviews
 */
router.get(
  "/:id/reviews",
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT r.*, 
         CASE WHEN r.is_anonymous THEN 'Anonymous' ELSE u.first_name || ' ' || LEFT(u.last_name, 1) || '.' END AS patient_name,
         CASE WHEN r.is_anonymous THEN NULL ELSE u.profile_image_url END AS patient_image
       FROM reviews r
       JOIN users u ON r.patient_id = u.id
       WHERE r.doctor_id = $1 AND r.is_flagged = FALSE
       ORDER BY r.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.params.id, parseInt(limit), parseInt(offset)]
    );

    const count = await query(
      "SELECT COUNT(*) FROM reviews WHERE doctor_id = $1 AND is_flagged = FALSE",
      [req.params.id]
    );

    const ratingDist = await query(
      `SELECT rating, COUNT(*) AS count FROM reviews WHERE doctor_id = $1 GROUP BY rating ORDER BY rating DESC`,
      [req.params.id]
    );

    res.json(
      ApiResponse.paginated(
        { reviews: result.rows, ratingDistribution: ratingDist.rows },
        { total: parseInt(count.rows[0].count), page: parseInt(page), limit: parseInt(limit) },
        "Reviews fetched"
      )
    );
  })
);

/**
 * GET /api/doctors/specializations
 */
router.get(
  "/meta/specializations",
  asyncHandler(async (req, res) => {
    const result = await query(
      "SELECT * FROM specializations ORDER BY name"
    );
    res.json(ApiResponse.success(result.rows, "Specializations fetched"));
  })
);

module.exports = router;
