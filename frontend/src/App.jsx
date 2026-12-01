import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './hooks/useAuth'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardLayout from './layouts/DashboardLayout'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import EquipmentExplorerPage from './pages/EquipmentExplorerPage'
import EquipmentDetailPage from './pages/EquipmentDetailPage'
import ReportFaultPage from './pages/ReportFaultPage'
import MyReportsPage from './pages/MyReportsPage'
import MaintenanceManagementPage from './pages/MaintenanceManagementPage'
import ManageEquipmentPage from './pages/ManageEquipmentPage'
import LaboratoriesPage from './pages/LaboratoriesPage'
import UsersManagementPage from './pages/UsersManagementPage'
import AnalyticsPage from './pages/AnalyticsPage'

function EquipmentQrRoute() {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user) {
    return <DashboardLayout />
  }
  return <EquipmentDetailPage />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* QR Code destination route: accessible publicly & inside dashboard when signed in */}
          <Route path="/equipment/:assetId" element={<EquipmentQrRoute />}>
            <Route index element={<EquipmentDetailPage />} />
          </Route>

          {/* Authenticated Application Routes */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/equipment" element={<EquipmentExplorerPage />} />
            <Route path="/report-fault" element={<ReportFaultPage />} />
            <Route path="/my-reports" element={<MyReportsPage />} />

            <Route
              path="/maintenance"
              element={
                <ProtectedRoute allowedRoles={['staff', 'admin']}>
                  <MaintenanceManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/manage-equipment"
              element={
                <ProtectedRoute allowedRoles={['staff', 'admin']}>
                  <ManageEquipmentPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute allowedRoles={['staff', 'admin']}>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/laboratories"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <LaboratoriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <UsersManagementPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
