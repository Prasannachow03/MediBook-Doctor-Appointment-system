/**
 * DoctorAppointments.jsx — Doctor views and manages all their appointments
 */

import React, { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Calendar, Clock, CheckCircle, XCircle, Users,
  ChevronLeft, ChevronRight, Search, RefreshCw,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { appointmentAPI } from "../../api/axios";
import { format, isToday } from "date-fns";
import toast from "react-hot-toast";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const STATUS_CONFIG = {
  pending:   { label: "Pending",   badge: "badge-yellow" },
  confirmed: { label: "Confirmed", badge: "badge-green"  },
  completed: { label: "Completed", badge: "badge-gray"   },
  rejected:  { label: "Rejected",  badge: "badge-red"    },
  cancelled: { label: "Cancelled", badge: "badge-red"    },
};

export default function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [statusFilter, setStatus]       = useState("pending");
  const [dateFilter, setDate]           = useState("");
  const [page, setPage]                 = useState(1);
  const [total, setTotal]               = useState(0);
  const [updating, setUpdating]         = useState(null);
  const [rejectModal, setRejectModal]   = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const LIMIT = 10;

  const fetchAppointments = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const { data } = await appointmentAPI.getMyAppointments({
        status: statusFilter || undefined,
        date:   dateFilter   || undefined,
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
  }, [statusFilter, dateFilter]);

  useEffect(() => { fetchAppointments(1); }, [statusFilter, dateFilter]);

  const updateStatus = async (id, status, reason) => {
    setUpdating(id);
    try {
      await appointmentAPI.updateStatus(id, { status, reason });
      toast.success(`Appointment ${status}`);
      setAppointments((prev) =>
        prev.map((a) => a.id === id ? { ...a, status, rejection_reason: reason } : a)
      );
      setRejectModal(null);
      setRejectReason("");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Update failed");
    } finally {
      setUpdating(null);
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <Sidebar>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="page-title">My Appointments</h1>
          <p className="text-gray-500 mt-1">{total} total appointments</p>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <div className="flex gap-2 flex-wrap flex-1">
            {["", "pending", "confirmed", "completed", "rejected", "cancelled"].map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  statusFilter === s
                    ? "bg-primary-600 text-white border-primary-600"
                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                }`}
              >
                {s ? s.charAt(0).toUpperCase() + s.slice(1) : "All"}
              </button>
            ))}
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDate(e.target.value)}
            className="input-field w-44"
          />
        </div>

        {/* Appointments */}
        {loading ? (
          <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
        ) : appointments.length === 0 ? (
          <div className="card py-16 text-center">
            <Calendar className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="font-semibold text-gray-500">No appointments found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => {
              const cfg = STATUS_CONFIG[appt.status] || STATUS_CONFIG.pending;
              const isApptToday = isToday(new Date(appt.appointment_date));

              return (
                <motion.div
                  key={appt.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`card p-5 ${isApptToday ? "ring-2 ring-primary-200" : ""}`}
                >
                  {isApptToday && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full mb-3">
                      <span className="w-1.5 h-1.5 bg-primary-500 rounded-full animate-pulse" />
                      Today
                    </span>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                    {/* Patient avatar */}
                    <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {appt.patient_image ? (
                        <img src={appt.patient_image} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Users className="w-5 h-5 text-gray-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <h3 className="font-bold text-gray-900">{appt.patient_name}</h3>
                          <p className="text-xs text-gray-500">{appt.patient_email} · {appt.patient_phone}</p>
                        </div>
                        <span className={cfg.badge}>{cfg.label}</span>
                      </div>

                      <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-600">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-primary-500" />
                          {format(new Date(appt.appointment_date), "MMMM d, yyyy")}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-primary-500" />
                          {appt.start_time?.slice(0, 5)} – {appt.end_time?.slice(0, 5)}
                        </span>
                        <span className="font-semibold text-gray-900">₹{appt.consultation_fee}</span>
                      </div>

                      {appt.reason_for_visit && (
                        <p className="mt-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2 italic">
                          Patient: "{appt.reason_for_visit}"
                        </p>
                      )}

                      {/* Action buttons */}
                      <div className="flex gap-3 mt-4">
                        {appt.status === "pending" && (
                          <>
                            <button
                              onClick={() => updateStatus(appt.id, "confirmed")}
                              disabled={updating === appt.id}
                              className="btn-primary text-xs px-3 py-2"
                            >
                              {updating === appt.id ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle className="w-3.5 h-3.5" />
                              )}
                              Confirm
                            </button>
                            <button
                              onClick={() => setRejectModal(appt.id)}
                              disabled={updating === appt.id}
                              className="btn-danger text-xs px-3 py-2"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {appt.status === "confirmed" && (
                          <button
                            onClick={() => updateStatus(appt.id, "completed")}
                            disabled={updating === appt.id}
                            className="btn-secondary text-xs px-3 py-2"
                          >
                            {updating === appt.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                            )}
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3">
            <button onClick={() => fetchAppointments(page-1)} disabled={page===1} className="btn-secondary px-3 py-2 disabled:opacity-40">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
            <button onClick={() => fetchAppointments(page+1)} disabled={page===totalPages} className="btn-secondary px-3 py-2 disabled:opacity-40">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold text-gray-900 mb-3">Reject Appointment</h3>
            <p className="text-sm text-gray-500 mb-4">Provide a reason (optional):</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              className="input-field resize-none mb-4"
              placeholder="E.g. Not available on this date, schedule conflict…"
            />
            <div className="flex gap-3">
              <button onClick={() => { setRejectModal(null); setRejectReason(""); }} className="btn-secondary flex-1">Cancel</button>
              <button
                onClick={() => updateStatus(rejectModal, "rejected", rejectReason)}
                disabled={updating === rejectModal}
                className="btn-danger flex-1"
              >
                {updating === rejectModal ? <RefreshCw className="w-4 h-4 animate-spin mx-auto" /> : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Sidebar>
  );
}
