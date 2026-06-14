/**
 * Sidebar.jsx
 * Responsive sidebar layout with role-based nav links
 */

import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Calendar, Search, Users, Settings, LogOut,
  Stethoscope, ClipboardList, Clock, BarChart2, UserCheck,
  Menu, X, ChevronRight, Bell,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import NotificationBell from "./NotificationBell";

const NAV_LINKS = {
  patient: [
    { to: "/dashboard",    icon: LayoutDashboard, label: "Dashboard" },
    { to: "/search",       icon: Search,          label: "Find Doctors" },
    { to: "/appointments", icon: Calendar,         label: "My Appointments" },
  ],
  doctor: [
    { to: "/doctor/dashboard",    icon: LayoutDashboard, label: "Dashboard" },
    { to: "/doctor/appointments", icon: ClipboardList,   label: "Appointments" },
    { to: "/doctor/availability", icon: Clock,           label: "Availability" },
  ],
  admin: [
    { to: "/admin",              icon: BarChart2,    label: "Analytics" },
    { to: "/admin/users",        icon: Users,        label: "Users" },
    { to: "/admin/doctors",      icon: UserCheck,    label: "Doctors" },
    { to: "/admin/appointments", icon: ClipboardList, label: "Appointments" },
  ],
};

export default function Sidebar({ children }) {
  const { user, logout } = useAuth();
  const { unreadCount } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = NAV_LINKS[user?.role] || [];
  const roleColors = {
    patient: "bg-blue-600",
    doctor:  "bg-teal-600",
    admin:   "bg-violet-600",
  };
  const roleLabel = { patient: "Patient", doctor: "Doctor", admin: "Admin" };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-100">
        <div className="w-9 h-9 bg-gradient-medical rounded-xl flex items-center justify-center shadow-sm flex-shrink-0">
          <Stethoscope className="w-5 h-5 text-white" />
        </div>
        <div>
          <span className="text-lg font-bold text-gray-900 tracking-tight">MediBook</span>
          <p className="text-xs text-gray-400 -mt-0.5">Healthcare Platform</p>
        </div>
      </div>

      {/* User card */}
      <div className="mx-4 mt-4 p-3 bg-gray-50 rounded-xl flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl ${roleColors[user?.role] || "bg-primary-600"} flex items-center justify-center text-white font-semibold text-sm flex-shrink-0`}>
          {user?.first_name?.[0]}{user?.last_name?.[0]}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 truncate">
            {user?.first_name} {user?.last_name}
          </p>
          <span className="text-xs text-gray-500">{roleLabel[user?.role]}</span>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-4 mt-6 space-y-1 overflow-y-auto">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-4 mb-2">
          Navigation
        </p>
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/dashboard" || to === "/doctor/dashboard" || to === "/admin"}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">{label}</span>
            {label === "My Appointments" && unreadCount > 0 && (
              <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-4 pb-6 pt-2 border-t border-gray-100 mt-4">
        <button
          onClick={logout}
          className="sidebar-link w-full text-red-500 hover:text-red-600 hover:bg-red-50"
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-[260px] bg-white border-r border-gray-100 flex-shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed left-0 top-0 bottom-0 w-[260px] bg-white z-50 lg:hidden shadow-2xl"
          >
            <SidebarContent />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header bar */}
        <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-4 lg:px-6 flex-shrink-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden btn-ghost p-2"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1 lg:flex-none" />
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="hidden lg:flex items-center gap-2 text-sm">
              <span className="text-gray-500">Hi,</span>
              <span className="font-semibold text-gray-900">{user?.first_name}</span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
