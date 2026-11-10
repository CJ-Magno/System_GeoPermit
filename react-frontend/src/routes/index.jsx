import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AppLayout from '../layouts/AppLayout'

import LoginPage from '../pages/Login'
import OverviewPage from '../pages/Overview'
import BuildingsPage from '../pages/Buildings'
import BuildingDetailPage from '../pages/BuildingDetail'
import AddBuildingPage from '../pages/AddBuilding'
import EditBuildingPage from '../pages/EditBuilding'
import PermitsPage from '../pages/Permits'
import AddPermitPage from '../pages/AddPermit'
import PermitDetailPage from '../pages/PermitDetail'
import MapPage from '../pages/Map'
import ReportsPage from '../pages/Reports'
import UsersPage from '../pages/Users'
import ProfilePage from '../pages/Profile'
import NotFoundPage from '../pages/NotFound'
import ForbiddenPage from '../pages/Forbidden'

function ProtectedRoute({ children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return children
}

function RoleGuard({ roles, children }) {
  const { user } = useAuth()
  if (!roles.includes(user?.role_name)) return <Navigate to="/403" replace />
  return children
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/buildings" element={<BuildingsPage />} />
        <Route path="/buildings/new" element={<AddBuildingPage />} />
        <Route path="/buildings/:id" element={<BuildingDetailPage />} />
        <Route path="/buildings/:id/edit" element={<EditBuildingPage />} />
        <Route path="/permits" element={<PermitsPage />} />
        <Route path="/permits/new" element={<AddPermitPage />} />
        <Route path="/permits/:id" element={<PermitDetailPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/users" element={
          <RoleGuard roles={['System Administrator']}><UsersPage /></RoleGuard>
        } />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
    </Routes>
  )
}
