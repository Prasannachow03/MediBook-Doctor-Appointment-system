/**
 * MyAppointments.jsx — Patient's appointments list with cancel/reschedule
 */

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Calendar, Clock, CheckCircle, XCircle, RotateCcw,
  Stethoscope, Star, ChevronDown, Filter,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { appointmentAPI, reviewAPI } from "../../api/axios";
import { format } from "date-fns";
import toast from "react-hot-toast";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const STATUS_CONFIG = {
  pending:     { label: "Pending",     color: "badge-yellow", dot: "bg-yellow-400" },
  confirmed:   { label: "Confirmed",   color: "badge-green",  dot: "bg-green-400" },
  completed:   { label: "Completed",   color: "badge-gray",   dot: "bg-gray-400" },
  cancelled:   { label: "Cancelled",   color: "badge-red",    dot: "bg-red-400" },
  rejected:    { label: "Rejected",    color: "badge-red",    dot: "bg-red-400" },
  rescheduled: { label: "Rescheduled", color: "badge-purple", dot: "bg-purple-400" },
};

export default function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage]                 = useState(1);
  const [total, setTotal]               = useState(0);
  const [reviewModal, setReviewModal]   = useState(null);
  const [reviewForm, setReviewForm]     = useState({ rating: 5, comment: "" });

  const fetchAppointments = async (pg = 1) => {
    setLoading(true);
    try {
      const { data } = await appointmentAPI.getMyAppointments({
        status: statusFilter || undefined,
        page: pg, limit: 8,
      });
      setAppointments(data.data || []);
      setTotal(data.pagination?.total || 0);
      setPage(pg);
    } catch (_) {
      toast.error("Failed to load appointments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAppointments(1); }, [statusFilter]);

  const handleCancel = async (id) => {
    if (!confirm("Are you sure you want to cancel this appointment?")) return;
    try {
      await appointmentAPI.updateStatus(id, { status: "cancelled" });
      toast.success("Appointment cancelled");
      fetchAppointments(page);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Cancellation failed");
    }
  };

  const submitReview = async () => {
    try {
      await reviewAPI.submit({ appointmentId: reviewModal, ...reviewForm });
      toast.success("Review submitted! ⭐");
      setReviewModal(null);
      setReviewForm({ rating: 5, comment: "" });
      fetchAppointments(page);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Review submission failed");
    }
  };

  return (
    <Sidebar>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="page-title">My Appointments</h1>
            <p className="text-gray-500 mt-1">{total} total appointments</p>
          </div>
          {/* Status filter */}
          <div className="flex gap-2 flex-wrap">
            {["", "pending", "confirmed", "completed", "cancelled"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  statusFilter === s
                    ? "bg-primary-600 text-white border-primary-600"
                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                }`}
              >
                {s ? STATUS_CONFIG[s]?.label : "All"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>
        ) : appointments.length === 0 ? (
          <div className="card py-16 text-center">
            <Calendar className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="font-semibold text-gray-500">No appointments found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => {
              const cfg = STATUS_CONFIG[appt.status] || STATUS_CONFIG.pending;
              const canCancel = ["pending", "confirmed"].includes(appt.status);
              const canReview = appt.status === "completed" && !appt.review_comment;
              return (
                <motion.div
                  key={appt.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="card p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                    {/* Doctor avatar */}
                    <div className="w-14 h-14 rounded-xl bg-primary-50 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {appt.doctor_image ? (
                        <img src={appt.doctor_image} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Stethoscope className="w-6 h-6 text-primary-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <h3 className="font-bold text-gray-900">Dr. {appt.doctor_name}</h3>
                          <p className="text-sm text-gray-500">{appt.specialization} · {appt.clinic_name}</p>
                        </div>
                        <span className={cfg.color}>{cfg.label}</span>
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
                          "{appt.reason_for_visit}"
                        </p>
                      )}
                      {appt.rejection_reason && (
                        <p className="mt-2 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                          Reason: {appt.rejection_reason}
                        </p>
                      )}

                      <div className="flex gap-3 mt-4">
                        {canCancel && (
                          <button
                            onClick={() => handleCancel(appt.id)}
                            className="btn-danger text-xs px-3 py-2"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                        {canReview && (
                          <button
                            onClick={() => setReviewModal(appt.id)}
                            className="btn-secondary text-xs px-3 py-2"
                          >
                            <Star className="w-3.5 h-3.5" /> Leave Review
                          </button>
                        )}
                        {appt.review_comment && (
                          <span className="flex items-center gap-1 text-xs text-amber-600">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> Reviewed
                          </span>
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
        {total > 8 && (
          <div className="flex justify-center gap-3">
            <button onClick={() => fetchAppointments(page - 1)} disabled={page === 1} className="btn-secondary disabled:opacity-40">Previous</button>
            <span className="flex items-center text-sm text-gray-600">Page {page}</span>
            <button onClick={() => fetchAppointments(page + 1)} disabled={appointments.length < 8} className="btn-secondary disabled:opacity-40">Next</button>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {reviewModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Leave a Review</h3>
            <div className="mb-4">
              <label className="label">Rating</label>
              <div className="flex gap-2">
                {[1,2,3,4,5].map((r) => (
                  <button
                    key={r}
                    onClick={() => setReviewForm((f) => ({ ...f, rating: r }))}
                    className="text-2xl transition-transform hover:scale-110"
                  >
                    {r <= reviewForm.rating ? "⭐" : "☆"}
                  </button>
                ))}
              </div>
            </div>
            <div className="mb-4">
              <label className="label">Comment</label>
              <textarea
                value={reviewForm.comment}
                onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                rows={3}
                className="input-field resize-none"
                placeholder="Share your experience…"
              />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setReviewModal(null)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={submitReview} className="btn-primary flex-1">Submit</button>
            </div>
          </div>
        </div>
      )}
    </Sidebar>
  );
}
