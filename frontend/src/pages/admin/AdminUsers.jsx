/**
 * AdminUsers.jsx — Manage all platform users
 */

import React, { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Search, Users, ShieldCheck, ShieldOff, RefreshCw,
  ChevronLeft, ChevronRight, Filter,
} from "lucide-react";
import Sidebar from "../../components/common/Sidebar";
import { adminAPI } from "../../api/axios";
import { format } from "date-fns";
import toast from "react-hot-toast";
import LoadingSpinner from "../../components/common/LoadingSpinner";

const ROLE_BADGE = {
  patient: "badge-blue",
  doctor:  "badge-green",
  admin:   "badge-purple",
};

export default function AdminUsers() {
  const [users, setUsers]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState("");
  const [roleFilter, setRole]   = useState("");
  const [page, setPage]         = useState(1);
  const [total, setTotal]       = useState(0);
  const [toggling, setToggling] = useState(null);
  const LIMIT = 15;

  const fetchUsers = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const { data } = await adminAPI.getUsers({
        search: search || undefined,
        role:   roleFilter || undefined,
        page: pg, limit: LIMIT,
      });
      setUsers(data.data || []);
      setTotal(data.pagination?.total || 0);
      setPage(pg);
    } catch (_) {
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => { fetchUsers(1); }, [roleFilter]);

  const toggleStatus = async (user) => {
    setToggling(user.id);
    try {
      await adminAPI.updateUserStatus(user.id, { isActive: !user.is_active });
      setUsers((prev) =>
        prev.map((u) => u.id === user.id ? { ...u, is_active: !u.is_active } : u)
      );
      toast.success(`User ${user.is_active ? "suspended" : "activated"} successfully`);
    } catch (_) {
      toast.error("Failed to update user status");
    } finally {
      setToggling(null);
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <Sidebar>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="page-title">User Management</h1>
            <p className="text-gray-500 mt-1">{total} registered users</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchUsers(1)}
              placeholder="Search by name or email…"
              className="input-field pl-10"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRole(e.target.value)}
            className="input-field w-40"
          >
            <option value="">All Roles</option>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
          <button onClick={() => fetchUsers(1)} className="btn-primary">
            <Search className="w-4 h-4" /> Search
          </button>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-6 py-4 font-semibold text-gray-600">User</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Role</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Phone</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Joined</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Status</th>
                  <th className="text-left px-4 py-4 font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <LoadingSpinner />
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-gray-400">
                      <Users className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                      No users found
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <motion.tr
                      key={user.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      {/* User */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary-50 flex items-center justify-center text-primary-700 font-bold text-sm flex-shrink-0">
                            {user.first_name?.[0]}{user.last_name?.[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate">
                              {user.first_name} {user.last_name}
                            </p>
                            <p className="text-xs text-gray-400 truncate">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-4 py-4">
                        <span className={ROLE_BADGE[user.role] || "badge-gray"}>
                          {user.role}
                        </span>
                      </td>

                      {/* Phone */}
                      <td className="px-4 py-4 text-gray-500 text-xs">
                        {user.phone || "—"}
                      </td>

                      {/* Joined */}
                      <td className="px-4 py-4 text-gray-500 text-xs">
                        {format(new Date(user.created_at), "MMM d, yyyy")}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4">
                        <span className={user.is_active ? "badge-green" : "badge-red"}>
                          {user.is_active ? "Active" : "Suspended"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-4">
                        {user.role !== "admin" && (
                          <button
                            onClick={() => toggleStatus(user)}
                            disabled={toggling === user.id}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                              user.is_active
                                ? "bg-red-50 text-red-600 hover:bg-red-100"
                                : "bg-green-50 text-green-600 hover:bg-green-100"
                            }`}
                          >
                            {toggling === user.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : user.is_active ? (
                              <ShieldOff className="w-3.5 h-3.5" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            {user.is_active ? "Suspend" : "Activate"}
                          </button>
                        )}
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-50">
              <p className="text-sm text-gray-500">
                Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => fetchUsers(page - 1)}
                  disabled={page === 1}
                  className="btn-secondary px-3 py-2 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => fetchUsers(page + 1)}
                  disabled={page === totalPages}
                  className="btn-secondary px-3 py-2 disabled:opacity-40"
                >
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
