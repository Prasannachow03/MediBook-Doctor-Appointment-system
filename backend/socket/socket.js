/**
 * Socket.io Event Handler
 * Manages real-time connections for notifications and live slot updates
 */

const jwt = require("jsonwebtoken");
const { query } = require("../config/db");

/**
 * Initialize Socket.io event handlers
 * @param {import('socket.io').Server} io
 */
function initSocket(io) {
  // Authenticate socket connections via JWT
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace("Bearer ", "");

      if (!token) {
        // Allow unauthenticated connections for read-only features
        socket.user = null;
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const result = await query(
        "SELECT id, email, role, first_name, last_name FROM users WHERE id = $1",
        [decoded.id]
      );

      if (result.rows[0]) {
        socket.user = result.rows[0];
      }

      next();
    } catch (err) {
      // Don't block connection on auth failure, just set user to null
      socket.user = null;
      next();
    }
  });

  io.on("connection", (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    // --------------------------------------------------------
    // Authenticated user joins their personal room
    // --------------------------------------------------------
    if (socket.user) {
      const userRoom = `user:${socket.user.id}`;
      socket.join(userRoom);
      console.log(`[Socket] ${socket.user.email} joined room ${userRoom}`);

      // Mark user as online
      io.emit("user:online", { userId: socket.user.id });
    }

    // --------------------------------------------------------
    // Join doctor's public calendar room (for live slot updates)
    // --------------------------------------------------------
    socket.on("join:doctor_calendar", (doctorId) => {
      const room = `doctor:${doctorId}`;
      socket.join(room);
      console.log(`[Socket] ${socket.id} joined calendar room: ${room}`);
    });

    socket.on("leave:doctor_calendar", (doctorId) => {
      socket.leave(`doctor:${doctorId}`);
    });

    // --------------------------------------------------------
    // Notification: mark as read
    // --------------------------------------------------------
    socket.on("notification:read", async (notificationId) => {
      if (!socket.user) return;
      try {
        await query(
          "UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2",
          [notificationId, socket.user.id]
        );
      } catch (err) {
        console.error("[Socket] notification:read error:", err.message);
      }
    });

    // --------------------------------------------------------
    // Typing indicator for doctor notes (optional feature)
    // --------------------------------------------------------
    socket.on("typing:start", (data) => {
      socket.to(`user:${data.targetUserId}`).emit("typing:start", {
        userId: socket.user?.id,
        name: socket.user?.first_name,
      });
    });

    socket.on("typing:stop", (data) => {
      socket.to(`user:${data.targetUserId}`).emit("typing:stop", {
        userId: socket.user?.id,
      });
    });

    // --------------------------------------------------------
    // Disconnect
    // --------------------------------------------------------
    socket.on("disconnect", (reason) => {
      console.log(`[Socket] Client disconnected: ${socket.id} — ${reason}`);
      if (socket.user) {
        io.emit("user:offline", { userId: socket.user.id });
      }
    });

    socket.on("error", (err) => {
      console.error("[Socket] Error:", err.message);
    });
  });

  console.log("✅ Socket.io initialized");
}

module.exports = { initSocket };
