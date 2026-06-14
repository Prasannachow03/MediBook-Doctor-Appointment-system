const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { asyncHandler, ApiResponse, AppError } = require("../utils/apiResponse");
const { query } = require("../config/db");
const appointmentService = require("../services/appointment.service");

/**
 * GET /api/appointments/doctor/stats
 * MUST be before /:id route
 */
router.get(
  "/doctor/stats",
  authenticate,
  authorize("doctor"),
  asyncHandler(async (req, res) => {
    const doctorResult = await query(
      "SELECT id FROM doctors WHERE user_id = $1",
      [req.user.id]
    );
    if (!doctorResult.rows[0]) throw new AppError("Doctor profile not found", 404);
    const doctorId = doctorResult.rows[0].id;

    const statsResult = await query(
      `SELECT
         COUNT(*) FILTER (WHERE appointment_date = CURRENT_DATE) AS today_total,
         COUNT(*) FILTER (WHERE appointment_date = CURRENT_DATE AND status = 'confirmed') AS today_confirmed,
         COUNT(*) FILTER (WHERE appointment_date = CURRENT_DATE AND status = 'pending') AS today_pending,
         COUNT(*) FILTER (WHERE appointment_date = CURRENT_DATE AND status = 'completed') AS today_completed,
         COUNT(*) FILTER (WHERE DATE_TRUNC('month', appointment_date) = DATE_TRUNC('month', CURRENT_DATE)) AS month_total,
         COALESCE(SUM(consultation_fee) FILTER (WHERE status = 'completed' AND DATE_TRUNC('month', appointment_date) = DATE_TRUNC('month', CURRENT_DATE)), 0) AS month_revenue
       FROM appointments WHERE doctor_id = $1`,
      [doctorId]
    );

    res.json(ApiResponse.success(statsResult.rows[0], "Doctor stats fetched"));
  })
);

/**
 * POST /api/appointments
 */
router.post(
  "/",
  authenticate,
  authorize("patient"),
  asyncHandler(async (req, res) => {
    const { doctorId, appointmentDate, startTime, reasonForVisit } = req.body;
    if (!doctorId || !appointmentDate || !startTime) {
      throw new AppError("doctorId, appointmentDate, and startTime are required", 400);
    }
    const io = req.app.get("io");
    const appointment = await appointmentService.bookAppointment({
      patientId: req.user.id,
      doctorId,
      appointmentDate,
      startTime,
      reasonForVisit,
      io,
    });
    res.status(201).json(ApiResponse.success(appointment, "Appointment booked successfully!"));
  })
);

/**
 * GET /api/appointments/my
 */
router.get(
  "/my",
  authenticate,
  asyncHandler(async (req, res) => {
    const { status, page = 1, limit = 10, date } = req.query;
    let result;

    if (req.user.role === "patient") {
      result = await appointmentService.getPatientAppointments(req.user.id, {
        status,
        page: parseInt(page),
        limit: parseInt(limit),
      });
    } else if (req.user.role === "doctor") {
      const doctorResult = await query(
        "SELECT id FROM doctors WHERE user_id = $1",
        [req.user.id]
      );
      if (!doctorResult.rows[0]) throw new AppError("Doctor profile not found", 404);

      result = await appointmentService.getDoctorAppointments(doctorResult.rows[0].id, {
        date,
        status,
        page: parseInt(page),
        limit: parseInt(limit),
      });
    }

    res.json(
      ApiResponse.paginated(
        result.appointments,
        { total: result.total, page: result.page, limit: result.limit },
        "Appointments fetched"
      )
    );
  })
);

/**
 * GET /api/appointments/:id
 */
router.get(
  "/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT 
         a.*,
         pu.first_name || ' ' || pu.last_name AS patient_name,
         pu.email AS patient_email, pu.phone AS patient_phone,
         pu.profile_image_url AS patient_image,
         du.first_name || ' ' || du.last_name AS doctor_name,
         du.profile_image_url AS doctor_image,
         s.name AS specialization,
         d.clinic_name, d.city, d.consultation_fee as current_fee,
         r.rating, r.comment AS review_comment
       FROM appointments a
       JOIN users pu ON a.patient_id = pu.id
       JOIN doctors d ON a.doctor_id = d.id
       JOIN users du ON d.user_id = du.id
       LEFT JOIN specializations s ON d.specialization_id = s.id
       LEFT JOIN reviews r ON r.appointment_id = a.id
       WHERE a.id = $1`,
      [req.params.id]
    );

    if (!result.rows[0]) throw new AppError("Appointment not found", 404);
    const appt = result.rows[0];
    const isPatientOwner = appt.patient_id === req.user.id;
    const isAdmin = req.user.role === "admin";
    const isDoctorOwner = req.user.role === "doctor";
    if (!isPatientOwner && !isDoctorOwner && !isAdmin) {
      throw new AppError("Unauthorized to view this appointment", 403);
    }
    res.json(ApiResponse.success(appt, "Appointment fetched"));
  })
);

/**
 * PATCH /api/appointments/:id/status
 */
router.patch(
  "/:id/status",
  authenticate,
  asyncHandler(async (req, res) => {
    const { status, reason } = req.body;
    if (!status) throw new AppError("Status is required", 400);
    const io = req.app.get("io");
    const updated = await appointmentService.updateAppointmentStatus({
      appointmentId: req.params.id,
      status,
      userId: req.user.id,
      userRole: req.user.role,
      reason,
      io,
    });
    res.json(ApiResponse.success(updated, `Appointment ${status} successfully`));
  })
);

/**
 * PATCH /api/appointments/:id/reschedule
 */
router.patch(
  "/:id/reschedule",
  authenticate,
  authorize("patient"),
  asyncHandler(async (req, res) => {
    const { newDate, newStartTime } = req.body;
    if (!newDate || !newStartTime) {
      throw new AppError("New date and start time are required", 400);
    }

    const apptResult = await query(
      "SELECT * FROM appointments WHERE id = $1 AND patient_id = $2",
      [req.params.id, req.user.id]
    );
    if (!apptResult.rows[0]) throw new AppError("Appointment not found or unauthorized", 404);

    const appt = apptResult.rows[0];
    if (!["pending", "confirmed"].includes(appt.status)) {
      throw new AppError("Cannot reschedule a completed or cancelled appointment", 400);
    }

    const apptDateTime = new Date(`${appt.appointment_date}T${appt.start_time}`);
    const hoursUntil = (apptDateTime - new Date()) / (1000 * 60 * 60);
    if (hoursUntil < 24) {
      throw new AppError("Cannot reschedule within 24 hours of appointment", 400);
    }

    const io = req.app.get("io");
    await appointmentService.updateAppointmentStatus({
      appointmentId: req.params.id,
      status: "rescheduled",
      userId: req.user.id,
      userRole: "patient",
      reason: `Rescheduled to ${newDate} at ${newStartTime}`,
      io,
    });

    const newAppt = await appointmentService.bookAppointment({
      patientId: req.user.id,
      doctorId: appt.doctor_id,
      appointmentDate: newDate,
      startTime: newStartTime,
      reasonForVisit: appt.reason_for_visit,
      io,
    });

    await query(
      "UPDATE appointments SET parent_appointment_id = $1, is_followup = TRUE WHERE id = $2",
      [req.params.id, newAppt.id]
    );

    res.json(ApiResponse.success(newAppt, "Appointment rescheduled successfully"));
  })
);

module.exports = router;