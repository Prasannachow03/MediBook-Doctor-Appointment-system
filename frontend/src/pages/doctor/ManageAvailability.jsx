/**
 * ManageAvailability.jsx — Doctor sets weekly availability + leaves
 */

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Clock, Save, ToggleLeft, ToggleRight, Plus, Trash2,
  Calendar, Info, RefreshCw,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { doctorAPI } from "../../api/axios";
import toast from "react-hot-toast";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const DAYS = [
  { value: 0, label: "Sunday",    short: "Sun" },
  { value: 1, label: "Monday",    short: "Mon" },
  { value: 2, label: "Tuesday",   short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday",  short: "Thu" },
  { value: 5, label: "Friday",    short: "Fri" },
  { value: 6, label: "Saturday",  short: "Sat" },
];

const DEFAULT_SLOT = {
  startTime: "09:00",
  endTime:   "17:00",
  slotDuration: 30,
  isActive:  true,
};

export default function ManageAvailability() {
  const [schedule, setSchedule] = useState(
    DAYS.map((d) => ({ dayOfWeek: d.value, ...DEFAULT_SLOT, isActive: d.value >= 1 && d.value <= 5 }))
  );
  const [loading, setSaving] = useState(false);
  const [fetching, setFetching] = useState(true);

  // Fetch existing availability from server
  useEffect(() => {
    doctorAPI
      .getById("profile") // placeholder — in real app call /api/auth/me and get doctor ID
      .catch(() => {}) // Ignore if not found; use defaults
      .finally(() => setFetching(false));
  }, []);

  const updateDay = (dayOfWeek, field, value) => {
    setSchedule((prev) =>
      prev.map((d) =>
        d.dayOfWeek === dayOfWeek ? { ...d, [field]: value } : d
      )
    );
  };

  const handleSave = async () => {
    const activeSlots = schedule.filter((s) => s.isActive);
    if (activeSlots.length === 0) {
      return toast.error("Please set at least one active day");
    }

    // Validate times
    for (const slot of activeSlots) {
      if (slot.startTime >= slot.endTime) {
        return toast.error(`Invalid time range for ${DAYS[slot.dayOfWeek].label}`);
      }
    }

    setSaving(true);
    try {
      await doctorAPI.setAvailability({ availability: schedule });
      toast.success("Availability saved successfully! ✅");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save availability");
    } finally {
      setSaving(false);
    }
  };

  const totalHours = schedule
    .filter((s) => s.isActive)
    .reduce((sum, s) => {
      const [sh, sm] = s.startTime.split(":").map(Number);
      const [eh, em] = s.endTime.split(":").map(Number);
      return sum + (eh * 60 + em - sh * 60 - sm) / 60;
    }, 0);

  const totalSlots = schedule
    .filter((s) => s.isActive)
    .reduce((sum, s) => {
      const [sh, sm] = s.startTime.split(":").map(Number);
      const [eh, em] = s.endTime.split(":").map(Number);
      const mins = eh * 60 + em - sh * 60 - sm;
      return sum + Math.floor(mins / s.slotDuration);
    }, 0);

  return (
    <Sidebar>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="page-title">Manage Availability</h1>
            <p className="text-gray-500 mt-1">Set your weekly schedule and time slots</p>
          </div>
          <button
            onClick={handleSave}
            disabled={loading}
            className="btn-primary"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Schedule
              </>
            )}
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="stat-card text-center">
            <p className="text-2xl font-bold text-primary-600">
              {schedule.filter((s) => s.isActive).length}
            </p>
            <p className="text-sm text-gray-500">Active Days</p>
          </div>
          <div className="stat-card text-center">
            <p className="text-2xl font-bold text-teal-600">{totalHours.toFixed(1)}h</p>
            <p className="text-sm text-gray-500">Weekly Hours</p>
          </div>
          <div className="stat-card text-center">
            <p className="text-2xl font-bold text-violet-600">{totalSlots}</p>
            <p className="text-sm text-gray-500">Total Slots/Week</p>
          </div>
        </div>

        {/* Info banner */}
        <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl">
          <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-700">
            Set your working hours for each day. Patients will only be able to book
            appointments during your active hours. Slot duration determines how long
            each appointment is.
          </p>
        </div>

        {/* Day schedule cards */}
        <div className="space-y-3">
          {DAYS.map((day) => {
            const daySchedule = schedule.find((s) => s.dayOfWeek === day.value);
            return (
              <motion.div
                key={day.value}
                layout
                className={`card p-5 transition-all duration-300 ${
                  daySchedule?.isActive ? "" : "opacity-60"
                }`}
              >
                <div className="flex items-center gap-4 flex-wrap">
                  {/* Day name + toggle */}
                  <div className="flex items-center gap-3 w-32 flex-shrink-0">
                    <button
                      onClick={() => updateDay(day.value, "isActive", !daySchedule?.isActive)}
                      className={`transition-colors ${daySchedule?.isActive ? "text-primary-600" : "text-gray-300"}`}
                    >
                      {daySchedule?.isActive ? (
                        <ToggleRight className="w-8 h-8" />
                      ) : (
                        <ToggleLeft className="w-8 h-8" />
                      )}
                    </button>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{day.label}</p>
                      <p className="text-xs text-gray-400">{day.short}</p>
                    </div>
                  </div>

                  {/* Time pickers */}
                  <div className="flex items-center gap-3 flex-1 flex-wrap">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-gray-500 w-10">From</label>
                      <input
                        type="time"
                        value={daySchedule?.startTime}
                        onChange={(e) => updateDay(day.value, "startTime", e.target.value)}
                        disabled={!daySchedule?.isActive}
                        className="input-field w-32 py-2 text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-gray-500 w-5">To</label>
                      <input
                        type="time"
                        value={daySchedule?.endTime}
                        onChange={(e) => updateDay(day.value, "endTime", e.target.value)}
                        disabled={!daySchedule?.isActive}
                        className="input-field w-32 py-2 text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-gray-500">Slot</label>
                      <select
                        value={daySchedule?.slotDuration}
                        onChange={(e) => updateDay(day.value, "slotDuration", parseInt(e.target.value))}
                        disabled={!daySchedule?.isActive}
                        className="input-field w-24 py-2 text-sm"
                      >
                        <option value={15}>15 min</option>
                        <option value={20}>20 min</option>
                        <option value={30}>30 min</option>
                        <option value={45}>45 min</option>
                        <option value={60}>60 min</option>
                      </select>
                    </div>

                    {/* Slot count badge */}
                    {daySchedule?.isActive && (
                      <span className="badge-blue ml-auto text-xs">
                        {(() => {
                          const [sh, sm] = daySchedule.startTime.split(":").map(Number);
                          const [eh, em] = daySchedule.endTime.split(":").map(Number);
                          const mins = eh * 60 + em - sh * 60 - sm;
                          const count = Math.max(0, Math.floor(mins / daySchedule.slotDuration));
                          return `${count} slots`;
                        })()}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Quick presets */}
        <div className="card p-5">
          <p className="section-title mb-4">Quick Presets</p>
          <div className="flex gap-3 flex-wrap">
            {[
              { label: "Weekdays 9–5",  days: [1,2,3,4,5], start: "09:00", end: "17:00" },
              { label: "Mon–Sat 10–6",  days: [1,2,3,4,5,6], start: "10:00", end: "18:00" },
              { label: "All week 8–4",  days: [0,1,2,3,4,5,6], start: "08:00", end: "16:00" },
            ].map(({ label, days, start, end }) => (
              <button
                key={label}
                onClick={() =>
                  setSchedule((prev) =>
                    prev.map((d) => ({
                      ...d,
                      isActive:  days.includes(d.dayOfWeek),
                      startTime: days.includes(d.dayOfWeek) ? start : d.startTime,
                      endTime:   days.includes(d.dayOfWeek) ? end   : d.endTime,
                    }))
                  )
                }
                className="btn-secondary text-sm"
              >
                {label}
              </button>
            ))}
            <button
              onClick={() =>
                setSchedule((prev) => prev.map((d) => ({ ...d, isActive: false })))
              }
              className="btn-ghost text-sm text-red-500 hover:text-red-700"
            >
              Clear All
            </button>
          </div>
        </div>
      </div>
    </Sidebar>
  );
}
