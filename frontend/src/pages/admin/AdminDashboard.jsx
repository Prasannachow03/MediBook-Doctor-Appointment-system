/**
 * AdminDashboard.jsx — Analytics dashboard with Recharts
 */

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Users, Stethoscope, Calendar, DollarSign, Clock, TrendingUp, UserCheck,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { adminAPI } from "../../api/axios";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import { format } from "date-fns";

const PIE_COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading]     = useState(true);
  const [period, setPeriod]       = useState("30");

  useEffect(() => {
    adminAPI.getAnalytics({ period })
      .then(({ data }) => setAnalytics(data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [period]);

  if (loading) return <Sidebar><div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div></Sidebar>;

  const ov = analytics?.overview || {};

  const overviewCards = [
    { label: "Total Patients",       value: ov.total_patients || 0,   icon: Users,        color: "text-blue-600",   bg: "bg-blue-50" },
    { label: "Approved Doctors",     value: ov.total_doctors || 0,    icon: Stethoscope,  color: "text-teal-600",   bg: "bg-teal-50" },
    { label: "Total Appointments",   value: ov.total_appointments || 0, icon: Calendar,   color: "text-violet-600", bg: "bg-violet-50" },
    { label: "Pending Appointments", value: ov.pending_appointments || 0, icon: Clock,    color: "text-yellow-600", bg: "bg-yellow-50" },
    { label: "Total Revenue",        value: `₹${Number(ov.total_revenue || 0).toLocaleString()}`, icon: DollarSign, color: "text-green-600", bg: "bg-green-50" },
    { label: "Pending Approvals",    value: ov.pending_doctor_approvals || 0, icon: UserCheck, color: "text-red-600", bg: "bg-red-50" },
  ];

  return (
    <Sidebar>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="page-title">Admin Analytics</h1>
            <p className="text-gray-500 mt-1">Platform overview and insights</p>
          </div>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="input-field w-40"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </div>

        {/* Overview stats */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {overviewCards.map(({ label, value, icon: Icon, color, bg }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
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

        {/* Charts row */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Revenue over time */}
          <div className="card p-6">
            <h2 className="section-title mb-4">Revenue Over Time</h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={analytics?.revenueByDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                <Tooltip formatter={(v) => [`₹${v}`, "Revenue"]} labelStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Appointments by status */}
          <div className="card p-6">
            <h2 className="section-title mb-4">Appointments by Status</h2>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={analytics?.appointmentsByStatus || []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {(analytics?.appointmentsByStatus || []).map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily appointments chart */}
        <div className="card p-6">
          <h2 className="section-title mb-4">Daily Appointments</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={analytics?.revenueByDay || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip labelStyle={{ fontSize: 12 }} />
              <Bar dataKey="appointments" fill="#0d9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top Doctors */}
        {analytics?.topDoctors?.length > 0 && (
          <div className="card">
            <div className="p-6 border-b border-gray-50">
              <h2 className="section-title">Top Performing Doctors</h2>
            </div>
            <div className="divide-y divide-gray-50">
              {analytics.topDoctors.map((doc, i) => (
                <div key={doc.id} className="flex items-center gap-4 px-6 py-4">
                  <span className="w-6 text-sm font-bold text-gray-400">#{i + 1}</span>
                  <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center flex-shrink-0">
                    {doc.profile_image_url ? (
                      <img src={doc.profile_image_url} alt="" className="w-full h-full rounded-xl object-cover" />
                    ) : (
                      <Stethoscope className="w-5 h-5 text-primary-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">{doc.name}</p>
                    <p className="text-xs text-gray-500">{doc.specialization}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-900">{doc.total_appointments} appts</p>
                    <p className="text-xs text-amber-600">⭐ {parseFloat(doc.average_rating).toFixed(1)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sidebar>
  );
}
