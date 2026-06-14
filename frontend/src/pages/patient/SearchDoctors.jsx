/**
 * SearchDoctors.jsx
 * Patient's doctor search page with filters, cards, and booking modal
 */

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, SlidersHorizontal, Star, MapPin, Clock, DollarSign,
  X, ChevronLeft, ChevronRight, Stethoscope, Calendar,
} from "lucide-react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import Sidebar from "../../components/common/Sidebar";
import { doctorAPI, appointmentAPI } from "../../api/axios";
import { useSocket } from "../../context/SocketContext";
import { format } from "date-fns";
import toast from "react-hot-toast";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const SPECIALIZATIONS = [
  "All", "Cardiology", "Dermatology", "Neurology", "Orthopedics",
  "Pediatrics", "Gynecology", "Ophthalmology", "ENT", "Psychiatry",
  "General Medicine", "Endocrinology",
];

export default function SearchDoctors() {
  const [params, setParams] = useSearchParams();
  const { joinDoctorCalendar, leaveDoctorCalendar, socket } = useSocket();

  const [doctors, setDoctors]           = useState([]);
  const [loading, setLoading]           = useState(false);
  const [page, setPage]                 = useState(1);
  const [total, setTotal]               = useState(0);
  const [showFilters, setShowFilters]   = useState(false);

  // Booking modal state
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate]     = useState(null);
  const [slots, setSlots]                   = useState([]);
  const [slotsLoading, setSlotsLoading]     = useState(false);
  const [selectedSlot, setSelectedSlot]     = useState(null);
  const [reason, setReason]                 = useState("");
  const [booking, setBooking]               = useState(false);

  // Filter state
  const [filters, setFilters] = useState({
    search:         params.get("search") || "",
    specialization: params.get("specialization") || "",
    city:           "",
    minRating:      "",
    maxFee:         "",
    sortBy:         "average_rating",
  });

  const LIMIT = 9;

  const fetchDoctors = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const queryParams = {
        ...filters,
        specialization: filters.specialization === "All" ? "" : filters.specialization,
        page: pg,
        limit: LIMIT,
      };
      const { data } = await doctorAPI.search(queryParams);
      setDoctors(data.data || []);
      setTotal(data.pagination?.total || 0);
      setPage(pg);
    } catch (_) {
      toast.error("Failed to load doctors");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchDoctors(1); }, [fetchDoctors]);

  // Fetch slots when date changes
  useEffect(() => {
    if (!selectedDoctor || !selectedDate) return;
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    setSlotsLoading(true);
    setSelectedSlot(null);
    doctorAPI
      .getAvailability(selectedDoctor.id, dateStr)
      .then(({ data }) => setSlots(data.data?.slots || []))
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [selectedDate, selectedDoctor]);

  // Socket: update slots in real time
  useEffect(() => {
    if (!selectedDoctor || !socket) return;
    joinDoctorCalendar(selectedDoctor.id);

    const handleSlotTaken = ({ date, startTime }) => {
      const curDate = selectedDate ? format(selectedDate, "yyyy-MM-dd") : null;
      if (date === curDate) {
        setSlots((prev) =>
          prev.map((s) =>
            s.startTime === startTime ? { ...s, isAvailable: false, isBooked: true } : s
          )
        );
        if (selectedSlot?.startTime === startTime) {
          setSelectedSlot(null);
          toast.error("That slot was just taken! Please select another.");
        }
      }
    };

    const handleSlotFreed = ({ date, startTime }) => {
      const curDate = selectedDate ? format(selectedDate, "yyyy-MM-dd") : null;
      if (date === curDate) {
        setSlots((prev) =>
          prev.map((s) =>
            s.startTime === startTime ? { ...s, isAvailable: true, isBooked: false } : s
          )
        );
      }
    };

    socket.on("slot:taken",  handleSlotTaken);
    socket.on("slot:freed",  handleSlotFreed);

    return () => {
      socket.off("slot:taken",  handleSlotTaken);
      socket.off("slot:freed",  handleSlotFreed);
      leaveDoctorCalendar(selectedDoctor.id);
    };
  }, [selectedDoctor, socket, selectedDate, selectedSlot]);

  const handleBook = async () => {
    if (!selectedDate || !selectedSlot) return toast.error("Please select a date and time slot");
    setBooking(true);
    try {
      await appointmentAPI.book({
        doctorId: selectedDoctor.id,
        appointmentDate: format(selectedDate, "yyyy-MM-dd"),
        startTime: selectedSlot.startTime,
        reasonForVisit: reason,
      });
      toast.success("Appointment booked successfully! 🎉");
      setSelectedDoctor(null);
      setSelectedDate(null);
      setSelectedSlot(null);
      setReason("");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Booking failed");
    } finally {
      setBooking(false);
    }
  };

  const closeModal = () => {
    setSelectedDoctor(null);
    setSelectedDate(null);
    setSelectedSlot(null);
    setReason("");
    setSlots([]);
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <Sidebar>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="page-title">Find a Doctor</h1>
          <p className="text-gray-500 mt-1">Search from {total} verified healthcare professionals</p>
        </div>

        {/* Search & Filter bar */}
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 relative min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && fetchDoctors(1)}
              placeholder="Search by name or clinic…"
              className="input-field pl-10"
            />
          </div>
          <input
            type="text"
            value={filters.city}
            onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
            placeholder="City"
            className="input-field w-36"
          />
          <select
            value={filters.sortBy}
            onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
            className="input-field w-44"
          >
            <option value="average_rating">Top Rated</option>
            <option value="experience">Most Experienced</option>
            <option value="fee_asc">Lowest Fee</option>
            <option value="fee_desc">Highest Fee</option>
          </select>
          <button onClick={() => fetchDoctors(1)} className="btn-primary">
            <Search className="w-4 h-4" /> Search
          </button>
        </div>

        {/* Specialization chips */}
        <div className="flex gap-2 flex-wrap">
          {SPECIALIZATIONS.map((s) => (
            <button
              key={s}
              onClick={() => {
                setFilters((f) => ({ ...f, specialization: s === "All" ? "" : s }));
              }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${
                (filters.specialization === s || (s === "All" && !filters.specialization))
                  ? "bg-primary-600 text-white border-primary-600"
                  : "bg-white text-gray-600 border-gray-200 hover:border-primary-300"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Doctor grid */}
        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>
        ) : doctors.length === 0 ? (
          <div className="card py-16 text-center">
            <Stethoscope className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="font-semibold text-gray-500">No doctors found</p>
            <p className="text-sm text-gray-400 mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <motion.div
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.06 } } }}
            className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {doctors.map((doc) => (
              <motion.div
                key={doc.id}
                variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
                className="card-hover p-5 flex flex-col"
              >
                {/* Avatar + name */}
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary-50 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {doc.profile_image_url ? (
                      <img src={doc.profile_image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Stethoscope className="w-7 h-7 text-primary-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-gray-900 truncate">Dr. {doc.first_name} {doc.last_name}</h3>
                    <p className="text-sm text-primary-600 font-medium truncate">{doc.specialization || "General"}</p>
                    <div className="flex items-center gap-1 mt-1">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      <span className="text-sm font-semibold text-gray-900">{parseFloat(doc.average_rating || 0).toFixed(1)}</span>
                      <span className="text-xs text-gray-400">({doc.total_reviews} reviews)</span>
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="space-y-2 mb-4 flex-1">
                  {doc.clinic_name && (
                    <p className="text-xs text-gray-500 flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5 flex-shrink-0" /> {doc.clinic_name}
                    </p>
                  )}
                  {doc.city && (
                    <p className="text-xs text-gray-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 flex-shrink-0" /> {doc.city}, {doc.state}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 flex-shrink-0" /> {doc.experience_years} years experience
                  </p>
                </div>

                <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
                  <div>
                    <p className="text-xs text-gray-400">Consultation Fee</p>
                    <p className="text-base font-bold text-gray-900">₹{doc.consultation_fee}</p>
                  </div>
                  <button
                    onClick={() => setSelectedDoctor(doc)}
                    className="btn-primary text-sm px-4 py-2"
                  >
                    <Calendar className="w-4 h-4" /> Book
                  </button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3">
            <button
              onClick={() => fetchDoctors(page - 1)}
              disabled={page === 1}
              className="btn-secondary px-3 py-2 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-600 font-medium">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => fetchDoctors(page + 1)}
              disabled={page === totalPages}
              className="btn-secondary px-3 py-2 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* ── Booking Modal ── */}
      <AnimatePresence>
        {selectedDoctor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && closeModal()}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            >
              {/* Modal header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-100">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Book with Dr. {selectedDoctor.first_name} {selectedDoctor.last_name}
                  </h2>
                  <p className="text-sm text-gray-500 mt-0.5">{selectedDoctor.specialization} · ₹{selectedDoctor.consultation_fee}</p>
                </div>
                <button onClick={closeModal} className="btn-ghost p-2 rounded-xl">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Date picker */}
                <div>
                  <h3 className="section-title mb-3">Select Date</h3>
                  <div className="flex justify-center">
                    <DayPicker
                      mode="single"
                      selected={selectedDate}
                      onSelect={setSelectedDate}
                      disabled={{ before: new Date() }}
                      className="rounded-xl border border-gray-100 p-3"
                    />
                  </div>
                </div>

                {/* Time slots */}
                {selectedDate && (
                  <div>
                    <h3 className="section-title mb-3">
                      Available Slots — {format(selectedDate, "MMMM d, yyyy")}
                    </h3>
                    {slotsLoading ? (
                      <div className="flex justify-center py-6"><LoadingSpinner /></div>
                    ) : slots.length === 0 ? (
                      <div className="text-center py-6 bg-gray-50 rounded-xl">
                        <p className="text-gray-500 text-sm">No slots available on this day</p>
                        <p className="text-gray-400 text-xs mt-1">Please select a different date</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {slots.map((slot) => (
                          <button
                            key={slot.startTime}
                            disabled={!slot.isAvailable}
                            onClick={() => slot.isAvailable && setSelectedSlot(slot)}
                            className={
                              slot.isPast || !slot.isAvailable
                                ? "slot-past"
                                : selectedSlot?.startTime === slot.startTime
                                ? "slot-selected"
                                : "slot-available"
                            }
                          >
                            {slot.startTime}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Reason */}
                {selectedSlot && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <label className="label">Reason for Visit (optional)</label>
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Briefly describe your symptoms or concern…"
                      rows={3}
                      className="input-field resize-none"
                    />
                  </motion.div>
                )}

                {/* Summary & confirm */}
                {selectedDate && selectedSlot && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-primary-50 rounded-xl p-4 space-y-2"
                  >
                    <p className="font-semibold text-primary-900">Booking Summary</p>
                    <div className="text-sm text-primary-700 space-y-1">
                      <p>📅 {format(selectedDate, "EEEE, MMMM d, yyyy")}</p>
                      <p>🕒 {selectedSlot.startTime} – {selectedSlot.endTime}</p>
                      <p>💰 Consultation Fee: <strong>₹{selectedDoctor.consultation_fee}</strong></p>
                    </div>
                    <button
                      onClick={handleBook}
                      disabled={booking}
                      className="btn-primary w-full mt-3"
                    >
                      {booking ? (
                        <span className="flex items-center gap-2 justify-center">
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Booking…
                        </span>
                      ) : (
                        "Confirm Appointment"
                      )}
                    </button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Sidebar>
  );
}
