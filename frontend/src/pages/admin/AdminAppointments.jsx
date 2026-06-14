/**
 * AdminAppointments.jsx — All appointments with filters
 */

import React, { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Calendar, Search, ChevronLeft, ChevronRight, Filter,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { adminAPI } from "../../api/axios";
import { format } from "date-fns";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import toast from "react-hot-toast";

const STATUS_BADGE = {
  pending:   "badge-yellow",
  confirmed: "badge-green",
  completed: "badge-gray",
  cancelled: "badge-red",
  rejected:  "badge-red",
};

export default function AdminAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [status, setStatus]             = useState("");
  const [date, setDate]                 = useState("");
  const [page, setPage]                 = useState(1);
  const [total, setTotal]               = useState(0);
  const LIMIT = 15;

  const fetchAppointments = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const { data } = await adminAPI.getAppointments({
        status: status || undefined,
        date:   date   || undefined,
        page: pg, limit: LIMIT,
      });
      setAppointments(data.data || []);
      setTotal(data.pagination?.total || 0);
      setPage(pg);
    } catch (_) {
      toast.error("Failed to load appointments");
    } finally {
      setLoading(false);
    }
  }, [status, date]);

  useEffect(() => { fetchAppointments(1); }, [status, date]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <Sidebar>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="page-title">All Appointments</h1>
          <p className="text-gray-500 mt-1">{total} total appointments on platform</p>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field w-44"
          >
            <option value="">All Statuses</option>
            {["pending","confirmed","completed","cancelled","rejected"].map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field w-44"
          />
          <button onClick={() => { setStatus(""); setDate(""); }} className="btn-ghost text-sm">
            Reset
          </button>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-5 py-4 font-semibold text-gray-600">Patient</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Doctor</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Specialization</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Date & Time</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Fee</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={6} className="py-16 text-center"><LoadingSpinner /></td></tr>
                ) : appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-gray-400">
                      <Calendar className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                      No appointments found
                    </td>
                  </tr>
                ) : (
                  appointments.map((appt) => (
                    <motion.tr
                      key={appt.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900">{appt.patient_name}</p>
                        <p className="text-xs text-gray-400">{appt.patient_email}</p>
                      </td>
                      <td className="px-4 py-4 text-gray-700">Dr. {appt.doctor_name}</td>
                      <td className="px-4 py-4 text-gray-500 text-xs">{appt.specialization || "—"}</td>
                      <td className="px-4 py-4">
                        <p className="text-gray-900 font-medium">
                          {format(new Date(appt.appointment_date), "MMM d, yyyy")}
                        </p>
                        <p className="text-xs text-gray-400">{appt.start_time?.slice(0,5)} – {appt.end_time?.slice(0,5)}</p>
                      </td>
                      <td className="px-4 py-4 font-semibold text-gray-900">₹{appt.consultation_fee}</td>
                      <td className="px-4 py-4">
                        <span className={STATUS_BADGE[appt.status] || "badge-gray"}>
                          {appt.status}
                        </span>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-50">
              <p className="text-sm text-gray-500">
                Page {page} of {totalPages} — {total} results
              </p>
              <div className="flex gap-2">
                <button onClick={() => fetchAppointments(page-1)} disabled={page===1} className="btn-secondary px-3 py-2 disabled:opacity-40">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button onClick={() => fetchAppointments(page+1)} disabled={page===totalPages} className="btn-secondary px-3 py-2 disabled:opacity-40">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Sidebar>
  );
}
