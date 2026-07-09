/**
 * api.js
 * ======
 * Centralized wrapper around the Fetch API for talking to the
 * Flask backend. Every other JS file (students.js, subjects.js,
 * marks.js, results.js) calls through this module instead of
 * using fetch() directly, so:
 *   - The base URL only lives in one place
 *   - Error handling / JSON parsing is consistent everywhere
 */

const API_BASE_URL = "/api";

/**
 * Internal helper that performs the fetch call, parses the JSON
 * body, and throws a normalized Error (with `.data` attached)
 * when the backend reports failure.
 */
async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;

  const config = {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" },
  };

  if (options.body !== undefined) {
    config.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch (networkErr) {
    // Server unreachable / network failure
    const err = new Error("Cannot reach the server. Please make sure the backend is running.");
    err.data = null;
    throw err;
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch (parseErr) {
    payload = { success: false, message: "Invalid response from server." };
  }

  if (!response.ok || payload.success === false) {
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.data = payload;
    err.status = response.status;
    throw err;
  }

  return payload;
}

/** Public API client used across the app. */
const api = {
  get: (path) => request(path, { method: "GET" }),
  post: (path, body) => request(path, { method: "POST", body }),
  put: (path, body) => request(path, { method: "PUT", body }),
  delete: (path) => request(path, { method: "DELETE" }),

  // ---- Students ----
  students: {
    list: (search = "") => api.get(`/students${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    get: (id) => api.get(`/students/${id}`),
    create: (data) => api.post("/students", data),
    update: (id, data) => api.put(`/students/${id}`, data),
    remove: (id) => api.delete(`/students/${id}`),
  },

  // ---- Subjects ----
  subjects: {
    list: (search = "") => api.get(`/subjects${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    get: (id) => api.get(`/subjects/${id}`),
    create: (data) => api.post("/subjects", data),
    update: (id, data) => api.put(`/subjects/${id}`, data),
    remove: (id) => api.delete(`/subjects/${id}`),
  },

  // ---- Marks ----
  marks: {
    list: (search = "", studentId = null) => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (studentId) params.set("student_id", studentId);
      const qs = params.toString();
      return api.get(`/marks${qs ? `?${qs}` : ""}`);
    },
    get: (id) => api.get(`/marks/${id}`),
    create: (data) => api.post("/marks", data),
    update: (id, data) => api.put(`/marks/${id}`, data),
    remove: (id) => api.delete(`/marks/${id}`),
  },

  // ---- Results ----
  results: {
    list: (search = "") => api.get(`/results${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    get: (studentId) => api.get(`/results/${studentId}`),
    generate: (studentId) => api.post(`/results/generate/${studentId}`),
    remove: (resultId) => api.delete(`/results/${resultId}`),
  },

  // ---- Dashboard ----
  dashboard: {
    stats: () => api.get("/dashboard/stats"),
  },
};
