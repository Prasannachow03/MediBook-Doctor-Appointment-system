/**
 * Appointment Service
 * Core business logic for booking, cancelling, rescheduling appointments
 * Includes real-time notifications via Socket.io
 */

const { query, transaction } = require("../config/db");
const { AppError } = require("../utils/apiResponse");
const { sendAppointmentConfirmationEmail, sendCancellationEmail } = require("./email.service");
const { getCache, setCache, deleteCache } = require("../config/redis");

/**
 * Get available time slots for a doctor on a specific date
 * Considers: doctor availability schedule, leaves, and existing appointments
 */
async function getAvailableSlots(doctorId, date) {
  const cacheKey = `slots:${doctorId}:${date}`;

  // Try cache first
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const dateObj = new Date(date);
  const dayOfWeek = dateObj.getDay(); // 0=Sun, 6=Sat

  // Get doctor's availability for this day
  const availResult = await query(
    `SELECT da.*, d.consultation_fee
     FROM doctor_availability da
     JOIN doctors d ON da.doctor_id = d.id
     WHERE da.doctor_id = $1 AND da.day_of_week = $2 AND da.is_active = TRUE`,
    [doctorId, dayOfWeek]
  );

  if (availResult.rows.length === 0) {
    return []; // Doctor not available on this day
  }

  // Check if doctor is on leave
  const leaveResult = await query(
    "SELECT id FROM doctor_leaves WHERE doctor_id = $1 AND leave_date = $2",
    [doctorId, date]
  );

  if (leaveResult.rows.length > 0) {
    return []; // Doctor on leave
  }

  // Get already-booked slots for this date
  const bookedResult = await query(
    `SELECT start_time, end_time FROM appointments
     WHERE doctor_id = $1 AND appointment_date = $2
     AND status NOT IN ('cancelled', 'rejected')`,
    [doctorId, date]
  );

  const bookedTimes = bookedResult.rows.map((r) => r.start_time.substring(0, 5));

  // Generate all possible slots from availability windows
  const slots = [];
  for (const availability of availResult.rows) {
    const { start_time, end_time, slot_duration_minutes } = availability;
    let current = parseTime(start_time);
    const end = parseTime(end_time);

    while (current + slot_duration_minutes <= end) {
      const slotStart = formatTime(current);
      const slotEnd = formatTime(current + slot_duration_minutes);
      const isBooked = bookedTimes.includes(slotStart);
      const isPast = isSlotInPast(date, slotStart);

      slots.push({
        startTime: slotStart,
        endTime: slotEnd,
        isAvailable: !isBooked && !isPast,
        isBooked,
        isPast,
      });

      current += slot_duration_minutes;
    }
  }

  // Cache for 2 minutes
  await setCache(cacheKey, slots, 120);

  return slots;
}

/**
 * Book an appointment
 */
async function bookAppointment({
  patientId,
  doctorId,
  appointmentDate,
  startTime,
  reasonForVisit,
  io,
}) {
  return transaction(async (client) => {
    // Lock the doctor's row for the day to prevent double booking
    await client.query(
      `SELECT id FROM doctors WHERE id = $1 FOR UPDATE`,
      [doctorId]
    );

    // Verify slot is still available
    const conflictResult = await client.query(
      `SELECT id FROM appointments
       WHERE doctor_id = $1 AND appointment_date = $2 AND start_time = $3
       AND status NOT IN ('cancelled', 'rejected')`,
      [doctorId, appointmentDate, startTime]
    );

    if (conflictResult.rows.length > 0) {
      throw new AppError("This time slot is no longer available. Please choose another slot.", 409);
    }

    // Get doctor availability for slot duration and fee
    const dateObj = new Date(appointmentDate);
    const dayOfWeek = dateObj.getDay();

    const availResult = await client.query(
      `SELECT da.slot_duration_minutes, d.consultation_fee, d.user_id as doctor_user_id
       FROM doctor_availability da
       JOIN doctors d ON da.doctor_id = d.id
       WHERE da.doctor_id = $1 AND da.day_of_week = $2 AND da.is_active = TRUE
       LIMIT 1`,
      [doctorId, dayOfWeek]
    );

    if (!availResult.rows[0]) {
      throw new AppError("Doctor is not available on this day.", 400);
    }

    const { slot_duration_minutes, consultation_fee, doctor_user_id } =
      availResult.rows[0];

    // Calculate end time
    const startMinutes = parseTime(startTime);
    const endTime = formatTime(startMinutes + slot_duration_minutes);

    // Create appointment
    const apptResult = await client.query(
      `INSERT INTO appointments (
         patient_id, doctor_id, appointment_date, start_time, end_time,
         status, reason_for_visit, consultation_fee
       ) VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
       RETURNING *`,
      [patientId, doctorId, appointmentDate, startTime, endTime, reasonForVisit, consultation_fee]
    );

    const appointment = apptResult.rows[0];

    // Invalidate slots cache
    await deleteCache(`slots:${doctorId}:${appointmentDate}`);

    // Create notifications in DB
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type, related_id)
       VALUES 
       ($1, 'New Appointment Request', 'You have a new appointment request.', 'appointment_new', $2),
       ($3, 'Appointment Booked', 'Your appointment has been booked and is pending confirmation.', 'appointment_booked', $2)`,
      [doctor_user_id, appointment.id, patientId]
    );

    // Emit real-time events via Socket.io
    if (io) {
      io.to(`user:${doctor_user_id}`).emit("appointment:new", {
        appointment,
        message: "You have a new appointment request",
      });
      io.to(`user:${patientId}`).emit("appointment:created", {
        appointment,
        message: "Appointment booked successfully",
      });
      // Broadcast slot taken to all clients viewing this doctor's calendar
      io.to(`doctor:${doctorId}`).emit("slot:taken", {
        date: appointmentDate,
        startTime,
      });
    }

    // Send confirmation email (non-blocking)
    sendAppointmentConfirmationEmail(appointment).catch((err) =>
      console.warn("Email failed:", err.message)
    );

    return appointment;
  });
}

/**
 * Update appointment status (doctor confirms/rejects, patient cancels)
 */
async function updateAppointmentStatus({
  appointmentId,
  status,
  userId,
  userRole,
  reason,
  io,
}) {
  return transaction(async (client) => {
    const apptResult = await client.query(
      `SELECT a.*, d.user_id as doctor_user_id FROM appointments a
       JOIN doctors d ON a.doctor_id = d.id
       WHERE a.id = $1 FOR UPDATE`,
      [appointmentId]
    );

    const appointment = apptResult.rows[0];
    if (!appointment) throw new AppError("Appointment not found", 404);

    // Authorization checks
    if (userRole === "patient" && appointment.patient_id !== userId) {
      throw new AppError("Unauthorized", 403);
    }
    if (userRole === "doctor" && appointment.doctor_user_id !== userId) {
      throw new AppError("Unauthorized", 403);
    }

    // Validate status transition
    const allowedTransitions = {
      patient: { pending: ["cancelled"], confirmed: ["cancelled"] },
      doctor: { pending: ["confirmed", "rejected"], confirmed: ["completed"] },
      admin: { pending: ["confirmed", "rejected", "cancelled"], confirmed: ["cancelled", "completed"] },
    };

    const allowed = allowedTransitions[userRole]?.[appointment.status] || [];
    if (!allowed.includes(status)) {
      throw new AppError(
        `Cannot change status from ${appointment.status} to ${status}`,
        400
      );
    }

    // Update appointment
    const updateResult = await client.query(
      `UPDATE appointments
       SET status = $1, rejection_reason = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, reason || null, appointmentId]
    );

    const updated = updateResult.rows[0];

    // Invalidate slots cache if cancellation frees a slot
    if (["cancelled", "rejected"].includes(status)) {
      await deleteCache(
        `slots:${appointment.doctor_id}:${appointment.appointment_date}`
      );
    }

    // Notify the other party
    const notifyUserId =
      userRole === "doctor" ? appointment.patient_id : appointment.doctor_user_id;

    const statusMessages = {
      confirmed: "Your appointment has been confirmed!",
      rejected: "Your appointment has been declined.",
      cancelled: "An appointment has been cancelled.",
      completed: "Appointment marked as completed.",
    };

    await client.query(
      `INSERT INTO notifications (user_id, title, message, type, related_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        notifyUserId,
        `Appointment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        statusMessages[status],
        `appointment_${status}`,
        appointmentId,
      ]
    );

    // Real-time notification
    if (io) {
      io.to(`user:${notifyUserId}`).emit("appointment:status_changed", {
        appointment: updated,
        message: statusMessages[status],
      });

      if (["cancelled", "rejected"].includes(status)) {
        io.to(`doctor:${appointment.doctor_id}`).emit("slot:freed", {
          date: appointment.appointment_date,
          startTime: appointment.start_time,
        });
      }
    }

    // Email notification
    if (status === "cancelled") {
      sendCancellationEmail(updated).catch(() => {});
    }

    return updated;
  });
}

/**
 * Get appointments for a patient
 */
async function getPatientAppointments(patientId, { status, page = 1, limit = 10 }) {
  const offset = (page - 1) * limit;
  const conditions = ["a.patient_id = $1"];
  const params = [patientId];
  let paramIdx = 2;

  if (status) {
    conditions.push(`a.status = $${paramIdx++}`);
    params.push(status);
  }

  const where = conditions.join(" AND ");

  const countResult = await query(
    `SELECT COUNT(*) FROM appointments a WHERE ${where}`,
    params
  );

  const result = await query(
    `SELECT 
       a.*,
       u.first_name || ' ' || u.last_name AS doctor_name,
       u.profile_image_url AS doctor_image,
       s.name AS specialization,
       d.clinic_name, d.city, d.consultation_fee as current_fee
     FROM appointments a
     JOIN doctors d ON a.doctor_id = d.id
     JOIN users u ON d.user_id = u.id
     LEFT JOIN specializations s ON d.specialization_id = s.id
     WHERE ${where}
     ORDER BY a.appointment_date DESC, a.start_time DESC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limit, offset]
  );

  return {
    appointments: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    limit,
  };
}

/**
 * Get appointments for a doctor
 */
async function getDoctorAppointments(doctorId, { date, status, page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const conditions = ["a.doctor_id = $1"];
  const params = [doctorId];
  let paramIdx = 2;

  if (date) {
    conditions.push(`a.appointment_date = $${paramIdx++}`);
    params.push(date);
  }
  if (status) {
    conditions.push(`a.status = $${paramIdx++}`);
    params.push(status);
  }

  const where = conditions.join(" AND ");

  const countResult = await query(
    `SELECT COUNT(*) FROM appointments a WHERE ${where}`,
    params
  );

  const result = await query(
    `SELECT 
       a.*,
       u.first_name || ' ' || u.last_name AS patient_name,
       u.profile_image_url AS patient_image,
       u.phone AS patient_phone,
       u.email AS patient_email
     FROM appointments a
     JOIN users u ON a.patient_id = u.id
     WHERE ${where}
     ORDER BY a.appointment_date ASC, a.start_time ASC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limit, offset]
  );

  return {
    appointments: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    limit,
  };
}

// ============================================================
// Helpers
// ============================================================

function parseTime(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60).toString().padStart(2, "0");
  const minutes = (totalMinutes % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function isSlotInPast(dateStr, timeStr) {
  const slotDate = new Date(`${dateStr}T${timeStr}:00`);
  return slotDate < new Date();
}

module.exports = {
  getAvailableSlots,
  bookAppointment,
  updateAppointmentStatus,
  getPatientAppointments,
  getDoctorAppointments,
};
