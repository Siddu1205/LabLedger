import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

const api = axios.create({
  baseURL: API_BASE_URL,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('labledger_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('labledger_token')
      localStorage.removeItem('labledger_user')
    }
    return Promise.reject(error)
  }
)

export function resolveAssetUrl(path) {
  if (!path) return null
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${API_BASE_URL}${path}`
}

export const authService = {
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
}

export const laboratoryService = {
  list: () => api.get('/api/laboratories').then((r) => r.data),
  create: (payload) => api.post('/api/laboratories', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/api/laboratories/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/api/laboratories/${id}`),
}

export const equipmentService = {
  list: (params) => api.get('/api/equipment', { params }).then((r) => r.data),
  categories: () => api.get('/api/equipment/categories').then((r) => r.data),
  get: (identifier) => api.get(`/api/equipment/${identifier}`).then((r) => r.data),
  getPublic: (assetId) => api.get(`/api/equipment/public/${assetId}`).then((r) => r.data),
  create: (payload) => api.post('/api/equipment', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/api/equipment/${id}`, payload).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/api/equipment/${id}/status`, payload).then((r) => r.data),
  qrImageUrl: (assetId, download = false) =>
    `${API_BASE_URL}/api/equipment/${encodeURIComponent(assetId)}/qr${download ? '?download=true' : ''}`,
}

export const maintenanceService = {
  listReports: (params) => api.get('/api/maintenance/reports', { params }).then((r) => r.data),
  getReport: (id) => api.get(`/api/maintenance/reports/${id}`).then((r) => r.data),
  equipmentHistory: (equipmentId) =>
    api.get(`/api/maintenance/equipment/${equipmentId}/history`).then((r) => r.data),
  createReport: (formData) =>
    api
      .post('/api/maintenance/reports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  assignReport: (id, payload) =>
    api.post(`/api/maintenance/reports/${id}/assign`, payload).then((r) => r.data),
  updateStatus: (id, payload) =>
    api.patch(`/api/maintenance/reports/${id}/status`, payload).then((r) => r.data),
  addNote: (id, payload) =>
    api.post(`/api/maintenance/reports/${id}/notes`, payload).then((r) => r.data),
}

export const userService = {
  list: (params) => api.get('/api/users', { params }).then((r) => r.data),
  listStaff: () => api.get('/api/users/staff').then((r) => r.data),
  updateRole: (id, role) => api.patch(`/api/users/${id}/role`, { role }).then((r) => r.data),
  updateStatus: (id, is_active) =>
    api.patch(`/api/users/${id}/status`, { is_active }).then((r) => r.data),
}

export const analyticsService = {
  summary: () => api.get('/api/analytics/summary').then((r) => r.data),
  overview: () => api.get('/api/analytics/overview').then((r) => r.data),
}

export default api
