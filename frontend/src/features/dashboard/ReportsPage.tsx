import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts'
import api from '../../utils/api'
import { KPICard } from '../../components/ui/Card'

interface LeadStats { [status: string]: number }
interface PipelineSummary { [stage: string]: { count: number; value: number } }

export function ReportsPage() {
  const [leadStats, setLeadStats] = useState<LeadStats>({})
  const [pipeline, setPipeline] = useState<PipelineSummary>({})
  const [revenue, setRevenue] = useState(0)

  useEffect(() => {
    api.get('/leads/stats').then(r => setLeadStats(r.data)).catch(() => {})
    api.get('/deals/pipeline').then(r => setPipeline(r.data)).catch(() => {})
    api.get('/deals/revenue').then(r => setRevenue(r.data.total_revenue ?? 0)).catch(() => {})
  }, [])

  const leadData = Object.entries(leadStats).map(([name, value]) => ({ name, value }))
  const pipelineData = Object.entries(pipeline).map(([stage, d]) => ({
    stage: stage.replace('_', ' '), count: d.count, value: d.value,
  }))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard label="Total Revenue" value={`$${Number(revenue).toLocaleString()}`} sub="Closed Won deals" />
        <KPICard label="Total Leads" value={Object.values(leadStats).reduce((a, b) => a + b, 0)} />
        <KPICard label="Converted Leads" value={leadStats.converted ?? 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Leads by Status</h3>
          {leadData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={leadData}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-gray-400 text-sm text-center py-12">No data</p>}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Deal Pipeline</h3>
          {pipelineData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={pipelineData}>
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, 'Value']} />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} name="Count" />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-gray-400 text-sm text-center py-12">No pipeline data</p>}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-base font-semibold text-gray-900 mb-4">Pipeline Value by Stage</h3>
        {pipelineData.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={pipelineData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, 'Value']} />
              <Line type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : <p className="text-gray-400 text-sm text-center py-8">No data</p>}
      </div>
    </div>
  )
}
