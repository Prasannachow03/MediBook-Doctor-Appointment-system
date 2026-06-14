/**
 * Email Service
 * Sends transactional emails using Nodemailer (Gmail SMTP)
 */

const nodemailer = require("nodemailer");

// Create reusable transporter
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || "smtp.gmail.com",
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: { rejectUnauthorized: false },
});

const FROM_EMAIL = process.env.EMAIL_FROM || "MediBook <noreply@medibook.com>";
const APP_URL = process.env.FRONTEND_URL || "http://localhost:5173";

/**
 * Base HTML email template
 */
function emailTemplate(title, content) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f5f7fa;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:600px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#0ea5e9,#2563eb);padding:32px 40px;text-align:center;">
      <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:-0.5px;">
        🏥 MediBook
      </h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">
        Your Health, Our Priority
      </p>
    </div>
    <!-- Content -->
    <div style="padding:40px;">
      ${content}
    </div>
    <!-- Footer -->
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:24px 40px;text-align:center;">
      <p style="margin:0;color:#94a3b8;font-size:13px;">
        © ${new Date().getFullYear()} MediBook. All rights reserved.
      </p>
      <p style="margin:8px 0 0;color:#94a3b8;font-size:12px;">
        <a href="${APP_URL}" style="color:#0ea5e9;text-decoration:none;">Visit MediBook</a>
      </p>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Send welcome email to new users
 */
async function sendWelcomeEmail(user) {
  if (!process.env.EMAIL_USER) return; // Skip if email not configured

  const content = `
    <h2 style="color:#1e293b;font-size:22px;margin:0 0 16px;">Welcome, ${user.first_name}! 👋</h2>
    <p style="color:#475569;line-height:1.7;margin:0 0 24px;">
      Your MediBook account has been created successfully. You can now book appointments
      with top-rated doctors near you.
    </p>
    <div style="background:#f0f9ff;border-radius:8px;padding:20px;margin:0 0 24px;">
      <p style="margin:0;color:#0369a1;font-weight:600;">Your Account Details</p>
      <p style="margin:8px 0 0;color:#475569;">Email: <strong>${user.email}</strong></p>
      <p style="margin:4px 0 0;color:#475569;">Role: <strong>${user.role}</strong></p>
    </div>
    <a href="${APP_URL}/dashboard" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:600;font-size:15px;">
      Get Started →
    </a>
  `;

  await transporter.sendMail({
    from: FROM_EMAIL,
    to: user.email,
    subject: "Welcome to MediBook! 🏥",
    html: emailTemplate("Welcome to MediBook", content),
  });
}

/**
 * Send appointment confirmation email
 */
async function sendAppointmentConfirmationEmail(appointment) {
  if (!process.env.EMAIL_USER) return;

  const { query } = require("../config/db");
  const result = await query(
    `SELECT 
       u.email, u.first_name,
       du.first_name || ' ' || du.last_name AS doctor_name,
       s.name AS specialization,
       d.clinic_name, d.clinic_address, d.city
     FROM appointments a
     JOIN users u ON a.patient_id = u.id
     JOIN doctors d ON a.doctor_id = d.id
     JOIN users du ON d.user_id = du.id
     LEFT JOIN specializations s ON d.specialization_id = s.id
     WHERE a.id = $1`,
    [appointment.id]
  );

  if (!result.rows[0]) return;
  const data = result.rows[0];

  const content = `
    <h2 style="color:#1e293b;font-size:22px;margin:0 0 16px;">Appointment Booked! 📅</h2>
    <p style="color:#475569;line-height:1.7;margin:0 0 24px;">
      Hi ${data.first_name}, your appointment has been successfully booked. Here are the details:
    </p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:24px;margin:0 0 24px;">
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:6px 0;color:#475569;">Doctor</td><td style="color:#1e293b;font-weight:600;">Dr. ${data.doctor_name}</td></tr>
        <tr><td style="padding:6px 0;color:#475569;">Specialization</td><td style="color:#1e293b;">${data.specialization || "General"}</td></tr>
        <tr><td style="padding:6px 0;color:#475569;">Date</td><td style="color:#1e293b;font-weight:600;">${new Date(appointment.appointment_date).toDateString()}</td></tr>
        <tr><td style="padding:6px 0;color:#475569;">Time</td><td style="color:#1e293b;font-weight:600;">${appointment.start_time} - ${appointment.end_time}</td></tr>
        <tr><td style="padding:6px 0;color:#475569;">Clinic</td><td style="color:#1e293b;">${data.clinic_name || "TBD"}</td></tr>
        <tr><td style="padding:6px 0;color:#475569;">Status</td><td style="color:#059669;font-weight:600;">Pending Confirmation</td></tr>
        <tr><td style="padding:6px 0;color:#475569;">Fee</td><td style="color:#1e293b;font-weight:600;">₹${appointment.consultation_fee}</td></tr>
      </table>
    </div>
    <a href="${APP_URL}/appointments" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:600;">
      View Appointment →
    </a>
  `;

  await transporter.sendMail({
    from: FROM_EMAIL,
    to: data.email,
    subject: "Appointment Booked — MediBook 📅",
    html: emailTemplate("Appointment Booked", content),
  });
}

/**
 * Send cancellation email
 */
async function sendCancellationEmail(appointment) {
  if (!process.env.EMAIL_USER) return;
  // Similar to confirmation but with cancellation messaging
  console.log(`[Email] Cancellation email for appointment ${appointment.id}`);
}

module.exports = {
  sendWelcomeEmail,
  sendAppointmentConfirmationEmail,
  sendCancellationEmail,
};
