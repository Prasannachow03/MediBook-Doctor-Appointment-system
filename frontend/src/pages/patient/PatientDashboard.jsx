/**
 * PatientDashboard.jsx
 * Patient's home screen showing stats, upcoming appointments, and quick actions
 */

import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Calendar, Search, Clock, CheckCircle, XCircle,
  ChevronRight, Stethoscope, Star, TrendingUp,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { appointmentAPI, doctorAPI } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { format, isToday, isTomorrow } from "date-fns";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const STATUS_CONFIG = {
  pending:   { label: "Pending",   color: "badge-yellow", icon: Clock },
  confirmed: { label: "Confirmed", color: "badge-green",  icon: CheckCircle },
  cancelled: { label: "Cancelled", color: "badge-red",    icon: XCircle },
  completed: { label: "Completed", color: "badge-gray",   icon: CheckCircle },
  rejected:  { label: "Rejected",  color: "badge-red",    icon: XCircle },
};

function formatDate(dateStr) {
  const d = new Date(dateStr);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  return format(d, "EEE, MMM d");
}

export default function PatientDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState({ total: 0, upcoming: 0, completed: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const { data } = await appointmentAPI.getMyAppointments({ limit: 5 });
        const appts = data.data || [];
        setAppointments(appts);
        setStats({
          total:     data.pagination?.total || 0,
          upcoming:  appts.filter((a) => ["pending", "confirmed"].includes(a.status)).length,
          completed: appts.filter((a) => a.status === "completed").length,
          cancelled: appts.filter((a) => a.status === "cancelled").length,
        });
      } catch (_) {}
      finally { setLoading(false); }
    }
    fetchData();
  }, []);

  const statCards = [
    { label: "Total Appointments", value: stats.total,     color: "text-primary-600", bg: "bg-primary-50" },
    { label: "Upcoming",           value: stats.upcoming,  color: "text-green-600",   bg: "bg-green-50" },
    { label: "Completed",          value: stats.completed, color: "text-gray-600",    bg: "bg-gray-50" },
    { label: "Cancelled",          value: stats.cancelled, color: "text-red-500",     bg: "bg-red-50" },
  ];

  return (
    <Sidebar>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Welcome */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <h1 className="page-title">Good morning, {user?.first_name}! 👋</h1>
            <p className="text-gray-500 mt-1">Here's an overview of your health journey.</p>
          </div>
          <Link to="/search" className="btn-primary">
            <Search className="w-4 h-4" /> Find a Doctor
          </Link>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map(({ label, value, color, bg }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="stat-card"
            >
              <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                <TrendingUp className={`w-5 h-5 ${color}`} />
              </div>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
              <p className="text-sm text-gray-500 mt-0.5">{label}</p>
            </motion.div>
          ))}
        </div>

        {/* Quick actions */}
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { to: "/search",       label: "Book Appointment", icon: Calendar, color: "from-blue-500 to-primary-600", desc: "Find & book a doctor" },
            { to: "/appointments", label: "My Appointments",  icon: Clock,    color: "from-teal-500 to-medical-600", desc: "View your schedule" },
            { to: "/search",       label: "Browse Doctors",   icon: Stethoscope, color: "from-violet-500 to-purple-600", desc: "Explore specialists" },
          ].map(({ to, label, icon: Icon, color, desc }) => (
            <Link key={to + label} to={to} className="card-hover p-5 flex items-center gap-4 group">
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}>
                <Icon className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">{label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 ml-auto group-hover:translate-x-1 transition-transform" />
            </Link>
          ))}
        </div>

        {/* Recent appointments */}
        <div className="card">
          <div className="flex items-center justify-between p-6 border-b border-gray-50">
            <h2 className="section-title">Recent Appointments</h2>
            <Link to="/appointments" className="text-sm text-primary-600 font-medium hover:underline flex items-center gap-1">
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner />
            </div>
          ) : appointments.length === 0 ? (
            <div className="py-12 text-center">
              <Calendar className="w-12 h-12 text-gray-200 mx-auto mb-3" />
              <p className="font-medium text-gray-500">No appointments yet</p>
              <p className="text-sm text-gray-400 mt-1">Book your first appointment today</p>
              <Link to="/search" className="btn-primary mt-4 inline-flex">
                <Search className="w-4 h-4" /> Find a Doctor
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {appointments.map((appt) => {
                const cfg = STATUS_CONFIG[appt.status] || STATUS_CONFIG.pending;
                const Icon = cfg.icon;
                return (
                  <div key={appt.id} className="flex items-center gap-4 p-5 hover:bg-gray-50/50 transition-colors">
                    {/* Doctor avatar */}
                    <div className="w-11 h-11 rounded-xl bg-primary-100 flex items-center justify-center flex-shrink-0">
                      {appt.doctor_image ? (
                        <img src={appt.doctor_image} alt="" className="w-11 h-11 rounded-xl object-cover" />
                      ) : (
                        <Stethoscope className="w-5 h-5 text-primary-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm truncate">Dr. {appt.doctor_name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{appt.specialization || "General"} · {appt.clinic_name}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-medium text-gray-900">{formatDate(appt.appointment_date)}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{appt.start_time?.slice(0, 5)}</p>
                    </div>
                    <span className={cfg.color}>{cfg.label}</span>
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
