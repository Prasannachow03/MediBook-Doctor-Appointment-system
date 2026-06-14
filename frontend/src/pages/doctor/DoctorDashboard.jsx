/**
 * DoctorDashboard.jsx
 */

import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Calendar, Users, DollarSign, Clock, CheckCircle,
  XCircle, ChevronRight, Star, TrendingUp, Stethoscope,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { appointmentAPI } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { format, isToday } from "date-fns";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import toast from "react-hot-toast";

const STATUS_CONFIG = {
  pending:   { label: "Pending",   badge: "badge-yellow" },
  confirmed: { label: "Confirmed", badge: "badge-green" },
  completed: { label: "Completed", badge: "badge-gray" },
  rejected:  { label: "Rejected",  badge: "badge-red" },
  cancelled: { label: "Cancelled", badge: "badge-red" },
};

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [stats, setStats]             = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [updating, setUpdating]         = useState(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [statsRes, apptRes] = await Promise.all([
          appointmentAPI.getDoctorStats(),
          appointmentAPI.getMyAppointments({
            date: format(new Date(), "yyyy-MM-dd"),
            limit: 10,
          }),
        ]);
        setStats(statsRes.data.data);
        setAppointments(apptRes.data.data || []);
      } catch (_) {}
      finally { setLoading(false); }
    }
    fetchData();
  }, []);

  const handleStatusUpdate = async (id, status) => {
    setUpdating(id);
    try {
      await appointmentAPI.updateStatus(id, { status });
      toast.success(`Appointment ${status}`);
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status } : a))
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || "Update failed");
    } finally {
      setUpdating(null);
    }
  };

  const statCards = stats ? [
    { label: "Today's Appointments", value: stats.today_total || 0,     icon: Calendar,    color: "text-primary-600", bg: "bg-primary-50" },
    { label: "Pending Today",        value: stats.today_pending || 0,    icon: Clock,       color: "text-yellow-600",  bg: "bg-yellow-50" },
    { label: "Completed Today",      value: stats.today_completed || 0,  icon: CheckCircle, color: "text-green-600",   bg: "bg-green-50" },
    { label: "Month Revenue",        value: `₹${stats.month_revenue || 0}`, icon: DollarSign, color: "text-violet-600", bg: "bg-violet-50" },
  ] : [];

  return (
    <Sidebar>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="page-title">Good morning, Dr. {user?.first_name}! 🩺</h1>
          <p className="text-gray-500 mt-1">Here's your schedule for {format(new Date(), "EEEE, MMMM d")}</p>
        </motion.div>

        {/* Stats */}
        {loading ? (
          <div className="flex justify-center py-12"><LoadingSpinner /></div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map(({ label, value, icon: Icon, color, bg }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="stat-card"
              >
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
                <p className="text-sm text-gray-500 mt-0.5">{label}</p>
              </motion.div>
            ))}
          </div>
        )}

        {/* Quick links */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Link to="/doctor/appointments" className="card-hover p-5 flex items-center gap-4 group">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Calendar className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-gray-900">All Appointments</p>
              <p className="text-xs text-gray-500 mt-0.5">View and manage all bookings</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link to="/doctor/availability" className="card-hover p-5 flex items-center gap-4 group">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-400 to-violet-600 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Clock className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-gray-900">Manage Schedule</p>
              <p className="text-xs text-gray-500 mt-0.5">Set your availability & time slots</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Today's schedule */}
        <div className="card">
          <div className="flex items-center justify-between p-6 border-b border-gray-50">
            <h2 className="section-title">Today's Schedule</h2>
            <Link to="/doctor/appointments" className="text-sm text-primary-600 font-medium hover:underline flex items-center gap-1">
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="flex justify-center py-10"><LoadingSpinner /></div>
          ) : appointments.length === 0 ? (
            <div className="py-12 text-center">
              <Calendar className="w-10 h-10 text-gray-200 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">No appointments today</p>
              <p className="text-xs text-gray-400 mt-1">Enjoy your free time! ☀️</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {appointments.map((appt) => {
                const cfg = STATUS_CONFIG[appt.status] || STATUS_CONFIG.pending;
                return (
                  <div key={appt.id} className="flex items-center gap-4 p-5 hover:bg-gray-50/40 transition-colors">
                    {/* Time badge */}
                    <div className="w-16 text-center flex-shrink-0">
                      <p className="text-sm font-bold text-primary-600">{appt.start_time?.slice(0, 5)}</p>
                      <p className="text-xs text-gray-400">{appt.end_time?.slice(0, 5)}</p>
                    </div>

                    {/* Patient avatar */}
                    <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {appt.patient_image ? (
                        <img src={appt.patient_image} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Users className="w-5 h-5 text-gray-400" />
                      )}
                    </div>

                    {/* Patient info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm truncate">{appt.patient_name}</p>
                      <p className="text-xs text-gray-500 truncate mt-0.5">{appt.reason_for_visit || "No reason specified"}</p>
                    </div>

                    <span className={cfg.badge}>{cfg.label}</span>

                    {/* Action buttons */}
                    {appt.status === "pending" && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleStatusUpdate(appt.id, "confirmed")}
                          disabled={updating === appt.id}
                          className="w-8 h-8 rounded-lg bg-green-50 hover:bg-green-100 flex items-center justify-center transition-colors"
                        >
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        </button>
                        <button
                          onClick={() => handleStatusUpdate(appt.id, "rejected")}
                          disabled={updating === appt.id}
                          className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 flex items-center justify-center transition-colors"
                        >
                          <XCircle className="w-4 h-4 text-red-600" />
                        </button>
                      </div>
                    )}
                    {appt.status === "confirmed" && (
                      <button
                        onClick={() => handleStatusUpdate(appt.id, "completed")}
                        disabled={updating === appt.id}
                        className="btn-secondary text-xs px-3 py-1.5"
                      >
                        Complete
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Sidebar>
  );
}
