import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Provider } from 'react-redux'
import { Toaster } from 'react-hot-toast'
import { store } from './store'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { DashboardLayout } from './layouts/DashboardLayout'
import { LoginPage } from './features/auth/LoginPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { LeadsPage } from './features/leads/LeadsPage'
import { DealsPage } from './features/deals/DealsPage'
import { TasksPage } from './features/tasks/TasksPage'
import { MessagesPage } from './features/communication/MessagesPage'
import { EscalationsPage } from './features/escalations/EscalationsPage'
import { UsersPage } from './features/users/UsersPage'
import { ReportsPage } from './features/dashboard/ReportsPage'

export default function App() {
  return (
    <Provider store={store}>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route path="/dashboard" element={
            <ProtectedRoute><DashboardLayout><DashboardPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/leads" element={
            <ProtectedRoute><DashboardLayout><LeadsPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/deals" element={
            <ProtectedRoute minLevel={2}><DashboardLayout><DealsPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/tasks" element={
            <ProtectedRoute><DashboardLayout><TasksPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/messages" element={
            <ProtectedRoute><DashboardLayout><MessagesPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/escalations" element={
            <ProtectedRoute minLevel={2}><DashboardLayout><EscalationsPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/users" element={
            <ProtectedRoute minLevel={3}><DashboardLayout><UsersPage /></DashboardLayout></ProtectedRoute>
          } />
          <Route path="/reports" element={
            <ProtectedRoute minLevel={2}><DashboardLayout><ReportsPage /></DashboardLayout></ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </Provider>
  )
}
