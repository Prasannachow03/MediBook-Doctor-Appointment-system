/**
 * Axios API Instance
 * - Auto-attaches JWT access token to all requests
 * - Auto-refreshes token on 401 and retries the original request
 * - Handles logout on refresh failure
 */

import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: false,
  headers: { "Content-Type": "application/json" },
});

// ── Request interceptor: attach access token ──────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor: handle 401 + token refresh ─────────────
let isRefreshing = false;
let failedQueue = [];

function processQueue(error, token = null) {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Queue the request while refresh is in progress
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem("refreshToken");

      if (!refreshToken) {
        isRefreshing = false;
        localStorage.clear();
        window.location.href = "/login";
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh-token`, {
          refreshToken,
        });

        const newAccessToken = data.data.accessToken;
        const newRefreshToken = data.data.refreshToken;

        localStorage.setItem("accessToken", newAccessToken);
        localStorage.setItem("refreshToken", newRefreshToken);

        api.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        isRefreshing = false;

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        localStorage.clear();
        window.location.href = "/login";
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ── Typed API helpers ─────────────────────────────────────────────
export const authAPI = {
  register:      (data)    => api.post("/auth/register", data),
  login:         (data)    => api.post("/auth/login", data),
  refreshToken:  (token)   => api.post("/auth/refresh-token", { refreshToken: token }),
  logout:        (token)   => api.post("/auth/logout", { refreshToken: token }),
  getMe:         ()        => api.get("/auth/me"),
  changePassword:(data)    => api.put("/auth/change-password", data),
};

export const doctorAPI = {
  search:          (params) => api.get("/doctors", { params }),
  getById:         (id)     => api.get(`/doctors/${id}`),
  getAvailability: (id, date) => api.get(`/doctors/${id}/availability`, { params: { date } }),
  updateProfile:   (data)   => api.put("/doctors/profile", data),
  setAvailability: (data)   => api.post("/doctors/availability", data),
  getReviews:      (id, params) => api.get(`/doctors/${id}/reviews`, { params }),
  getSpecializations: ()    => api.get("/doctors/meta/specializations"),
  uploadPhoto:     (formData) => api.post("/doctors/upload-photo", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  }),
};

export const appointmentAPI = {
  book:         (data)   => api.post("/appointments", data),
  getMyAppointments: (params) => api.get("/appointments/my", { params }),
  getById:      (id)     => api.get(`/appointments/${id}`),
  updateStatus: (id, data) => api.patch(`/appointments/${id}/status`, data),
  reschedule:   (id, data) => api.patch(`/appointments/${id}/reschedule`, data),
  getDoctorStats: ()     => api.get("/appointments/doctor/stats"),
};

export const reviewAPI = {
  submit:   (data)    => api.post("/reviews", data),
  reply:    (id, data) => api.post(`/reviews/${id}/reply`, data),
  delete:   (id)      => api.delete(`/reviews/${id}`),
};

export const adminAPI = {
  getAnalytics:    (params) => api.get("/admin/analytics", { params }),
  getUsers:        (params) => api.get("/admin/users", { params }),
  updateUserStatus:(id, data) => api.patch(`/admin/users/${id}/status`, data),
  getPendingDoctors: ()     => api.get("/admin/doctors/pending"),
  approveDoctor:   (id, data) => api.patch(`/admin/doctors/${id}/approve`, data),
  getAppointments: (params) => api.get("/admin/appointments", { params }),
};

export const notificationAPI = {
  getAll:   (params) => api.get("/patients/notifications", { params }),
  readAll:  ()       => api.patch("/patients/notifications/read-all"),
};

export default api;
