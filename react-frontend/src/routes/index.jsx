import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AppLayout from '../layouts/AppLayout'
import ErrorBoundary from '../components/ui/ErrorBoundary'

// Each page is its own chunk, downloaded only when first visited (smaller initial load)
const LoginPage = lazy(() => import('../pages/Login'))
const ResetPasswordPage = lazy(() => import('../pages/ResetPassword'))
const OverviewPage = lazy(() => import('../pages/Overview'))
const BuildingsPage = lazy(() => import('../pages/Buildings'))
const BuildingDetailPage = lazy(() => import('../pages/BuildingDetail'))
const AddBuildingPage = lazy(() => import('../pages/AddBuilding'))
const EditBuildingPage = lazy(() => import('../pages/EditBuilding'))
const PermitsPage = lazy(() => import('../pages/Permits'))
const AddPermitPage = lazy(() => import('../pages/AddPermit'))
const PermitDetailPage = lazy(() => import('../pages/PermitDetail'))
const MapPage = lazy(() => import('../pages/Map'))
const ReportsPage = lazy(() => import('../pages/Reports'))
const UsersPage = lazy(() => import('../pages/Users'))
const ProfilePage = lazy(() => import('../pages/Profile'))
const SystemLogPage = lazy(() => import('../pages/SystemLog'))
const NotFoundPage = lazy(() => import('../pages/NotFound'))
const ForbiddenPage = lazy(() => import('../pages/Forbidden'))

function ProtectedRoute({ children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return children
}

function RoleGuard({ roles, children }) {
  const { user } = useAuth()
  const roleName = user?.role?.role_name ?? user?.role_name
  if (!roles.includes(roleName)) return <Navigate to="/403" replace />
  return children
}

export default function AppRoutes() {
  return (
    <ErrorBoundary>
    <Suspense fallback={null}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/buildings" element={<BuildingsPage />} />
        <Route path="/buildings/new" element={
          <RoleGuard roles={['System Administrator']}><AddBuildingPage /></RoleGuard>
        } />
        <Route path="/buildings/:id" element={<BuildingDetailPage />} />
        <Route path="/buildings/:id/edit" element={
          <RoleGuard roles={['System Administrator', 'MEO Management']}><EditBuildingPage /></RoleGuard>
        } />
        <Route path="/permits" element={<PermitsPage />} />
        <Route path="/permits/new" element={
          <RoleGuard roles={['System Administrator', 'MEO Management']}><AddPermitPage /></RoleGuard>
        } />
        <Route path="/permits/:id" element={<PermitDetailPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/users" element={
          <RoleGuard roles={['System Administrator']}><UsersPage /></RoleGuard>
        } />
        <Route path="/system-log" element={
          <RoleGuard roles={['System Administrator']}><SystemLogPage /></RoleGuard>
        } />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
    </Routes>
    </Suspense>
    </ErrorBoundary>
  )
}
