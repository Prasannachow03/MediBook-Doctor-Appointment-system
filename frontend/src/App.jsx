import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import LoadingSpinner from "./components/common/LoadingSpinner";

const Landing            = lazy(() => import("./pages/Landing"));
const Login              = lazy(() => import("./pages/auth/Login"));
const Register           = lazy(() => import("./pages/auth/Register"));
const PatientDashboard   = lazy(() => import("./pages/patient/PatientDashboard"));
const SearchDoctors      = lazy(() => import("./pages/patient/SearchDoctors"));
const MyAppointments     = lazy(() => import("./pages/patient/MyAppointments"));
const DoctorProfile      = lazy(() => import("./pages/patient/DoctorProfile"));
const DoctorDashboard    = lazy(() => import("./pages/doctor/DoctorDashboard"));
const ManageAvailability = lazy(() => import("./pages/doctor/ManageAvailability"));
const DoctorAppointments = lazy(() => import("./pages/doctor/DoctorAppointments"));
const AdminDashboard     = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminUsers         = lazy(() => import("./pages/admin/AdminUsers"));
const AdminDoctors       = lazy(() => import("./pages/admin/AdminDoctors"));
const AdminAppointments  = lazy(() => import("./pages/admin/AdminAppointments"));
const NotFound           = lazy(() => import("./pages/NotFound"));

function ProtectedRoute({ children, roles }) {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return <LoadingSpinner fullScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) {
    if (user?.role === "admin")  return <Navigate to="/admin" replace />;
    if (user?.role === "doctor") return <Navigate to="/doctor/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Suspense fallback={<LoadingSpinner fullScreen />}>
          <Routes>
            <Route path="/"            element={<Landing />} />
            <Route path="/login"       element={<Login />} />
            <Route path="/register"    element={<Register />} />
            <Route path="/doctors/:id" element={<DoctorProfile />} />

            <Route path="/dashboard"    element={<ProtectedRoute roles={["patient"]}><PatientDashboard /></ProtectedRoute>} />
            <Route path="/search"       element={<ProtectedRoute roles={["patient"]}><SearchDoctors /></ProtectedRoute>} />
            <Route path="/appointments" element={<ProtectedRoute roles={["patient"]}><MyAppointments /></ProtectedRoute>} />

            <Route path="/doctor/dashboard"    element={<ProtectedRoute roles={["doctor"]}><DoctorDashboard /></ProtectedRoute>} />
            <Route path="/doctor/availability" element={<ProtectedRoute roles={["doctor"]}><ManageAvailability /></ProtectedRoute>} />
            <Route path="/doctor/appointments" element={<ProtectedRoute roles={["doctor"]}><DoctorAppointments /></ProtectedRoute>} />

            <Route path="/admin"              element={<ProtectedRoute roles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/users"        element={<ProtectedRoute roles={["admin"]}><AdminUsers /></ProtectedRoute>} />
            <Route path="/admin/doctors"      element={<ProtectedRoute roles={["admin"]}><AdminDoctors /></ProtectedRoute>} />
            <Route path="/admin/appointments" element={<ProtectedRoute roles={["admin"]}><AdminAppointments /></ProtectedRoute>} />

            <Route path="/unauthorized" element={
              <div className="flex items-center justify-center h-screen">
                <div className="text-center">
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">403 — Forbidden</h1>
                  <p className="text-gray-500">You don't have permission to view this page.</p>
                </div>
              </div>
            } />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </SocketProvider>
    </AuthProvider>
  );
}