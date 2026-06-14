import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Stethoscope, Plus, X, RefreshCw, CheckCircle,
  MapPin, Clock, Trash2, UserPlus,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { adminAPI } from "../../api/axios";
import api from "../../api/axios";
import toast from "react-hot-toast";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

const DEFAULT_FORM = {
  firstName: "", lastName: "", email: "",
  employeeId: "", specializationId: "", qualification: "",
  experienceYears: "", consultationFee: "", bio: "",
  clinicName: "", clinicAddress: "", city: "", state: "",
  workStartTime: "09:00", workEndTime: "17:00",
  workDays: [1,2,3,4,5],
};

export default function AdminDoctors() {
  const [doctors, setDoctors]         = useState([]);
  const [specializations, setSpecs]   = useState([]);
  const [loading, setLoading]         = useState(true);
  const [showModal, setShowModal]     = useState(false);
  const [form, setForm]               = useState(DEFAULT_FORM);
  const [saving, setSaving]           = useState(false);
  const [deleting, setDeleting]       = useState(null);

  useEffect(() => {
    fetchDoctors();
    api.get("/doctors/meta/specializations")
      .then(({ data }) => setSpecs(data.data || []))
      .catch(() => {});
  }, []);

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const { data } = await adminAPI.getUsers({ role: "doctor", limit: 100 });
      setDoctors(data.data || []);
    } catch {
      toast.error("Failed to load doctors");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleDay = (day) => {
    setForm((prev) => ({
      ...prev,
      workDays: prev.workDays.includes(day)
        ? prev.workDays.filter((d) => d !== day)
        : [...prev.workDays, day].sort(),
    }));
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    if (!form.firstName || !form.lastName || !form.email || !form.employeeId
      || !form.specializationId || !form.consultationFee || !form.qualification) {
      return toast.error("Please fill all required fields");
    }
    if (form.workDays.length === 0) {
      return toast.error("Please select at least one working day");
    }

    setSaving(true);
    try {
      // Step 1: Create doctor user account
      const { data: regData } = await api.post("/admin/add-doctor", {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        employeeId: form.employeeId,
        specializationId: parseInt(form.specializationId),
        qualification: form.qualification,
        experienceYears: parseInt(form.experienceYears) || 0,
        consultationFee: parseFloat(form.consultationFee),
        bio: form.bio,
        clinicName: form.clinicName,
        clinicAddress: form.clinicAddress,
        city: form.city,
        state: form.state,
        workStartTime: form.workStartTime,
        workEndTime: form.workEndTime,
        workDays: form.workDays,
      });

      toast.success(`Dr. ${form.firstName} ${form.lastName} added successfully! Default password: Doctor@123`);
      setShowModal(false);
      setForm(DEFAULT_FORM);
      fetchDoctors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add doctor");
    } finally {
      setSaving(false);
    }
  };

  const handleSuspend = async (user) => {
    try {
      await adminAPI.updateUserStatus(user.id, { isActive: !user.is_active });
      toast.success(`Doctor ${user.is_active ? "suspended" : "activated"}`);
      fetchDoctors();
    } catch {
      toast.error("Failed to update status");
    }
  };

  return (
    <Sidebar>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Doctor Management</h1>
            <p className="text-gray-500 mt-1">{doctors.length} doctors on platform</p>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-primary">
            <UserPlus className="w-4 h-4" /> Add Doctor
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-6 py-4 font-semibold text-gray-600">Doctor</th>
                    <th className="text-left px-4 py-4 font-semibold text-gray-600">Email</th>
                    <th className="text-left px-4 py-4 font-semibold text-gray-600">Status</th>
                    <th className="text-left px-4 py-4 font-semibold text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {doctors.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-16 text-center text-gray-400">
                        <Stethoscope className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                        No doctors found. Add your first doctor.
                      </td>
                    </tr>
                  ) : doctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center text-teal-700 font-bold text-sm">
                            {doc.first_name?.[0]}{doc.last_name?.[0]}
                          </div>
                          <p className="font-semibold text-gray-900">Dr. {doc.first_name} {doc.last_name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-gray-500">{doc.email}</td>
                      <td className="px-4 py-4">
                        <span className={doc.is_active ? "badge-green" : "badge-red"}>
                          {doc.is_active ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <button
                          onClick={() => handleSuspend(doc)}
                          className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                            doc.is_active
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-green-50 text-green-600 hover:bg-green-100"
                          }`}
                        >
                          {doc.is_active ? "Suspend" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add Doctor Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl w-full max-w-2xl my-4 shadow-2xl"
            >
              <div className="flex items-center justify-between p-6 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-primary-600" />
                  <h3 className="text-lg font-bold text-gray-900">Add New Doctor</h3>
                </div>
                <button onClick={() => { setShowModal(false); setForm(DEFAULT_FORM); }} className="btn-ghost p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddDoctor} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                {/* Personal Info */}
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Personal Information</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">First Name *</label>
                    <input name="firstName" value={form.firstName} onChange={handleChange} className="input-field" placeholder="Rahul" />
                  </div>
                  <div>
                    <label className="label">Last Name *</label>
                    <input name="lastName" value={form.lastName} onChange={handleChange} className="input-field" placeholder="Sharma" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Email *</label>
                    <input name="email" type="email" value={form.email} onChange={handleChange} className="input-field" placeholder="dr.rahul@hospital.com" />
                  </div>
                  <div>
                    <label className="label">Employee ID *</label>
                    <input name="employeeId" value={form.employeeId} onChange={handleChange} className="input-field" placeholder="EMP-2024-001" />
                  </div>
                </div>

                {/* Professional Info */}
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider pt-2">Professional Details</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Specialization *</label>
                    <select name="specializationId" value={form.specializationId} onChange={handleChange} className="input-field">
                      <option value="">Select specialization</option>
                      {specializations.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Qualification *</label>
                    <input name="qualification" value={form.qualification} onChange={handleChange} className="input-field" placeholder="MBBS, MD (Cardiology)" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Experience (years)</label>
                    <input name="experienceYears" type="number" value={form.experienceYears} onChange={handleChange} className="input-field" placeholder="5" min="0" />
                  </div>
                  <div>
                    <label className="label">Consultation Fee (₹) *</label>
                    <input name="consultationFee" type="number" value={form.consultationFee} onChange={handleChange} className="input-field" placeholder="500" min="0" />
                  </div>
                </div>
                <div>
                  <label className="label">Bio</label>
                  <textarea name="bio" value={form.bio} onChange={handleChange} rows={2} className="input-field resize-none" placeholder="Brief description about the doctor..." />
                </div>

                {/* Clinic Info */}
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider pt-2">Clinic Information</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Clinic Name</label>
                    <input name="clinicName" value={form.clinicName} onChange={handleChange} className="input-field" placeholder="City Health Clinic" />
                  </div>
                  <div>
                    <label className="label">City</label>
                    <input name="city" value={form.city} onChange={handleChange} className="input-field" placeholder="Hyderabad" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Clinic Address</label>
                    <input name="clinicAddress" value={form.clinicAddress} onChange={handleChange} className="input-field" placeholder="123 Main St" />
                  </div>
                  <div>
                    <label className="label">State</label>
                    <input name="state" value={form.state} onChange={handleChange} className="input-field" placeholder="Telangana" />
                  </div>
                </div>

                {/* Working Hours */}
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider pt-2">Working Hours</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Start Time *</label>
                    <input name="workStartTime" type="time" value={form.workStartTime} onChange={handleChange} className="input-field" />
                  </div>
                  <div>
                    <label className="label">End Time *</label>
                    <input name="workEndTime" type="time" value={form.workEndTime} onChange={handleChange} className="input-field" />
                  </div>
                </div>
                <div>
                  <label className="label">Working Days *</label>
                  <div className="flex gap-2 flex-wrap">
                    {DAYS.map((day, idx) => (
                      <button
                        key={day} type="button"
                        onClick={() => toggleDay(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          form.workDays.includes(idx)
                            ? "bg-primary-600 text-white border-primary-600"
                            : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        {day.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-blue-50 rounded-xl text-xs text-blue-700">
                  ℹ️ The doctor will receive login credentials. Default password: <strong>Doctor@123</strong> (they should change it after first login)
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => { setShowModal(false); setForm(DEFAULT_FORM); }} className="btn-secondary flex-1">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary flex-1">
                    {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <><UserPlus className="w-4 h-4" /> Add Doctor</>}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Sidebar>
  );
}