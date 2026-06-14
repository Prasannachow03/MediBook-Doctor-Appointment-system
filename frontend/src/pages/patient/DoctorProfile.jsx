/**
 * DoctorProfile.jsx — Public doctor profile page with reviews and booking
 */

import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Star, MapPin, Clock, DollarSign, Award, Languages,
  Calendar, ArrowLeft, Stethoscope, ChevronRight,
} from "lucide-react";
import { doctorAPI } from "../../api/axios";
import { format } from "date-fns";
import { useAuth } from "../../context/AuthContext";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import toast from "react-hot-toast";

const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export default function DoctorProfile() {
  const { id }          = useParams();
  const { isAuthenticated, isPatient } = useAuth();
  const [doctor, setDoctor]   = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      doctorAPI.getById(id),
      doctorAPI.getReviews(id, { limit: 5 }),
    ])
      .then(([docRes, revRes]) => {
        setDoctor(docRes.data.data);
        setReviews(revRes.data.data?.reviews || []);
      })
      .catch(() => toast.error("Doctor not found"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  );

  if (!doctor) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <p className="text-2xl font-bold text-gray-900">Doctor not found</p>
        <Link to="/" className="btn-primary mt-4 inline-flex">Go Home</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Back nav */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
          <Link to="/search" className="btn-ghost text-sm p-2">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="text-sm text-gray-500">Back to Search</span>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8 grid lg:grid-cols-3 gap-6">
        {/* Left column — Doctor info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Hero card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="card p-6"
          >
            <div className="flex items-start gap-5">
              <div className="w-24 h-24 rounded-2xl bg-primary-50 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {doctor.profile_image_url ? (
                  <img src={doctor.profile_image_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Stethoscope className="w-10 h-10 text-primary-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold text-gray-900">
                  Dr. {doctor.first_name} {doctor.last_name}
                </h1>
                <p className="text-primary-600 font-semibold mt-0.5">{doctor.specialization}</p>
                <p className="text-gray-500 text-sm mt-0.5">{doctor.qualification}</p>

                <div className="flex flex-wrap gap-4 mt-4 text-sm">
                  <div className="flex items-center gap-1.5 text-amber-600">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="font-bold">{parseFloat(doctor.average_rating || 0).toFixed(1)}</span>
                    <span className="text-gray-400">({doctor.total_reviews} reviews)</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-500">
                    <Award className="w-4 h-4" />
                    {doctor.experience_years} years experience
                  </div>
                  {doctor.city && (
                    <div className="flex items-center gap-1.5 text-gray-500">
                      <MapPin className="w-4 h-4" />
                      {doctor.city}, {doctor.state}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {doctor.bio && (
              <div className="mt-5 pt-5 border-t border-gray-50">
                <h3 className="text-sm font-semibold text-gray-700 mb-2">About</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{doctor.bio}</p>
              </div>
            )}
          </motion.div>

          {/* Availability preview */}
          {doctor.availability?.length > 0 && (
            <div className="card p-6">
              <h2 className="section-title mb-4">Weekly Availability</h2>
              <div className="grid grid-cols-7 gap-2">
                {DAYS.map((day, idx) => {
                  const slot = doctor.availability.find((a) => a.day_of_week === idx);
                  return (
                    <div
                      key={day}
                      className={`text-center rounded-xl p-3 ${
                        slot ? "bg-primary-50 text-primary-700" : "bg-gray-50 text-gray-300"
                      }`}
                    >
                      <p className="text-xs font-bold">{day}</p>
                      {slot ? (
                        <p className="text-xs mt-1">{slot.start_time?.slice(0,5)}</p>
                      ) : (
                        <p className="text-xs mt-1">Off</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reviews */}
          <div className="card p-6">
            <h2 className="section-title mb-4">Patient Reviews ({doctor.total_reviews})</h2>
            {reviews.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-4">No reviews yet</p>
            ) : (
              <div className="space-y-5">
                {reviews.map((review) => (
                  <div key={review.id} className="border-b border-gray-50 last:border-0 pb-5 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-600">
                          {review.patient_name?.[0] || "A"}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{review.patient_name}</p>
                          <p className="text-xs text-gray-400">
                            {format(new Date(review.created_at), "MMM d, yyyy")}
                          </p>
                        </div>
                      </div>
                      <div className="flex">
                        {[1,2,3,4,5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${s <= review.rating ? "fill-amber-400 text-amber-400" : "text-gray-200"}`}
                          />
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className="mt-2 text-sm text-gray-600 leading-relaxed">{review.comment}</p>
                    )}
                    {review.doctor_reply && (
                      <div className="mt-2 pl-3 border-l-2 border-primary-200">
                        <p className="text-xs font-semibold text-primary-700">Doctor's reply:</p>
                        <p className="text-xs text-gray-600 mt-0.5">{review.doctor_reply}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column — Booking card */}
        <div>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="card p-6 sticky top-6"
          >
            <h2 className="section-title mb-4">Book Appointment</h2>

            <div className="space-y-3 mb-5">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Consultation Fee</span>
                <span className="font-bold text-gray-900">₹{doctor.consultation_fee}</span>
              </div>
              {doctor.clinic_name && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Clinic</span>
                  <span className="font-medium text-gray-900 text-right">{doctor.clinic_name}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Slot Duration</span>
                <span className="font-medium text-gray-900">30 mins</span>
              </div>
            </div>

            {isAuthenticated && isPatient ? (
              <Link
                to={`/search?doctor=${doctor.id}`}
                className="btn-primary w-full justify-center"
              >
                <Calendar className="w-4 h-4" /> Book Now
              </Link>
            ) : (
              <Link to="/login" className="btn-primary w-full justify-center">
                Sign in to Book
              </Link>
            )}

            <p className="text-xs text-gray-400 text-center mt-3">
              Free cancellation up to 24 hours before
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
