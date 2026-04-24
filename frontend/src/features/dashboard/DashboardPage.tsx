import { useEffect, useState } from 'react'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import api from '../../utils/api'
import { useAuth } from '../../hooks/useAuth'
import { KPICard } from '../../components/ui/Card'

const STATUS_COLORS: Record<string, string> = {
  hot: '#ef4444', warm: '#f59e0b', cold: '#3b82f6',
  converted: '#10b981', lost: '#6b7280',
}

interface PersonalDashboard {
  user: { id: string; name: string }
  leads: Record<string, number>
  tasks: Record<string, number>
  followups_due_today: number
}

interface ExecutiveDashboard {
  total_leads: number
  converted_leads: number
  conversion_rate: number
  total_revenue: number
  active_users: number
}

export function DashboardPage() {
  const { user } = useAuth()
  const [personal, setPersonal] = useState<PersonalDashboard | null>(null)
  const [executive, setExecutive] = useState<ExecutiveDashboard | null>(null)

  useEffect(() => {
    api.get('/dashboard/personal').then(r => setPersonal(r.data)).catch(() => {})
    if ((user?.hierarchy_level ?? 0) >= 4) {
      api.get('/dashboard/executive').then(r => setExecutive(r.data)).catch(() => {})
    }
  }, [user])

  const leadPieData = Object.entries(personal?.leads ?? {}).map(([name, value]) => ({ name, value }))
  const taskBarData = Object.entries(personal?.tasks ?? {}).map(([name, value]) => ({ name, value }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {personal?.user.name ?? user?.full_name}
        </h1>
        <p className="text-gray-500 text-sm mt-1">Level {user?.hierarchy_level} — {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KPICard label="Total Leads" value={Object.values(personal?.leads ?? {}).reduce((a, b) => a + b, 0)} sub="All statuses" />
        <KPICard label="Hot Leads" value={personal?.leads?.hot ?? 0} sub="Requires immediate action" />
        <KPICard label="Follow-ups Today" value={personal?.followups_due_today ?? 0} sub="Scheduled for today" />
        <KPICard label="Tasks Pending" value={personal?.tasks?.pending ?? 0} sub="Open tasks" />
      </div>

      {executive && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KPICard label="Total Leads (Company)" value={executive.total_leads} />
          <KPICard label="Conversion Rate" value={`${executive.conversion_rate}%`} />
          <KPICard label="Total Revenue" value={`$${executive.total_revenue.toLocaleString()}`} />
          <KPICard label="Active Users" value={executive.active_users} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead Status Pie */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Leads by Status</h3>
          {leadPieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={leadPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                  {leadPieData.map(entry => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-400 text-sm text-center py-12">No lead data yet</p>
          )}
        </div>

        {/* Task Status Bar */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Task Status</h3>
          {taskBarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={taskBarData}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-400 text-sm text-center py-12">No task data yet</p>
          )}
        </div>
      </div>
    </div>
  )
}
