/**
 * SocketContext
 * Manages a single Socket.io connection, authenticated via JWT.
 * Provides the socket instance and helpers to components.
 */

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import toast from "react-hot-toast";

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export function SocketProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount]     = useState(0);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setConnected(false);
      }
      return;
    }

    const token = localStorage.getItem("accessToken");

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      console.log("[Socket] Connected:", socket.id);
    });

    socket.on("disconnect", (reason) => {
      setConnected(false);
      console.log("[Socket] Disconnected:", reason);
    });

    socket.on("connect_error", (err) => {
      console.warn("[Socket] Connection error:", err.message);
    });

    // ── Real-time appointment events ─────────────────────────────
    socket.on("appointment:new", ({ appointment, message }) => {
      pushNotification({ title: "New Appointment", message, type: "appointment_new", data: appointment });
      toast(`📅 ${message}`, { icon: "🩺" });
    });

    socket.on("appointment:created", ({ message }) => {
      pushNotification({ title: "Appointment Booked", message, type: "appointment_booked" });
      toast.success(message);
    });

    socket.on("appointment:status_changed", ({ appointment, message }) => {
      pushNotification({ title: "Appointment Update", message, type: "appointment_update", data: appointment });
      const icons = { confirmed: "✅", rejected: "❌", cancelled: "🚫", completed: "🏁" };
      toast(`${icons[appointment.status] || "📋"} ${message}`);
    });

    // ── Doctor status events ─────────────────────────────────────
    socket.on("doctor:status_changed", ({ status, message }) => {
      pushNotification({ title: "Profile Update", message, type: "doctor_status" });
      if (status === "approved") toast.success(message);
      else toast.error(message);
    });

    // ── Review events ────────────────────────────────────────────
    socket.on("review:new", ({ message }) => {
      pushNotification({ title: "New Review", message, type: "review" });
      toast(`⭐ ${message}`);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, user?.id]);

  function pushNotification(notif) {
    const newNotif = { ...notif, id: Date.now(), read: false, createdAt: new Date() };
    setNotifications((prev) => [newNotif, ...prev].slice(0, 50)); // keep last 50
    setUnreadCount((prev) => prev + 1);
  }

  function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }

  function joinDoctorCalendar(doctorId) {
    socketRef.current?.emit("join:doctor_calendar", doctorId);
  }

  function leaveDoctorCalendar(doctorId) {
    socketRef.current?.emit("leave:doctor_calendar", doctorId);
  }

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        notifications,
        unreadCount,
        markAllRead,
        joinDoctorCalendar,
        leaveDoctorCalendar,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
};
