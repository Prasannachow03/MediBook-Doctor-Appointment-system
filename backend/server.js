require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const { Server } = require("socket.io");
const rateLimit = require("express-rate-limit");

const { testConnection } = require("./config/db");
const { initRedis } = require("./config/redis");
const authRoutes = require("./routes/auth.routes");
const patientRoutes = require("./routes/patient.routes");
const doctorRoutes = require("./routes/doctor.routes");
const appointmentRoutes = require("./routes/appointment.routes");
const adminRoutes = require("./routes/admin.routes");
const reviewRoutes = require("./routes/review.routes");
const { initSocket } = require("./socket/socket");
const { ApiResponse } = require("./utils/apiResponse");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

initSocket(io);
app.set("io", io);

app.use(helmet({ crossOriginEmbedderPolicy: false, contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

const globalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: ApiResponse.error("Too many requests. Please try again later.", 429),
});
app.use(globalLimiter);
app.use(compression());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

const API = "/api";
app.use(`${API}/auth`, authRoutes);
app.use(`${API}/patients`, patientRoutes);
app.use(`${API}/doctors`, doctorRoutes);
app.use(`${API}/appointments`, appointmentRoutes);
app.use(`${API}/admin`, adminRoutes);
app.use(`${API}/reviews`, reviewRoutes);

app.get(`${API}/health`, (req, res) => {
  res.json(ApiResponse.success({ status: "OK", timestamp: new Date() }, "MediBook API is running"));
});

app.use((req, res) => {
  res.status(404).json(ApiResponse.error(`Route ${req.originalUrl} not found`, 404));
});

app.use((err, req, res, next) => {
  console.error("Error:", err.message);
  if (err.name === "ValidationError") return res.status(400).json(ApiResponse.error(err.message, 400));
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError")
    return res.status(401).json(ApiResponse.error("Invalid or expired token", 401));
  if (err.code === "23505") return res.status(409).json(ApiResponse.error("Resource already exists", 409));
  if (err.code === "23503") return res.status(400).json(ApiResponse.error("Referenced resource not found", 400));
  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === "production" ? "Internal server error" : err.message;
  res.status(statusCode).json(ApiResponse.error(message, statusCode));
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await testConnection();
    console.log("✅ PostgreSQL connected");

    if (process.env.REDIS_URL) {
      try {
        await initRedis();
        console.log("✅ Redis connected");
      } catch {
        console.warn("⚠️  Redis unavailable — caching disabled");
      }
    } else {
      console.log("ℹ️  Redis disabled");
    }

    server.listen(PORT, () => {
      console.log(`\n🚀 MediBook API running on http://localhost:${PORT}`);
      console.log(`💚 Health: http://localhost:${PORT}/api/health\n`);
    });
  } catch (err) {
    console.error("❌ Startup failed:", err.message);
    process.exit(1);
  }
}

startServer();
process.on("SIGTERM", () => server.close(() => process.exit(0)));
module.exports = { app, server, io };