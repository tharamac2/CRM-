import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import type { Escalation } from '../../types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'

const statusColor: Record<string, 'red' | 'yellow' | 'green'> = {
  open: 'red', acknowledged: 'yellow', resolved: 'green',
}
const typeColor: Record<string, 'orange' | 'red' | 'blue' | 'gray'> = {
  missed_followup: 'orange', pending_complaint: 'red', overdue_task: 'blue', manual: 'gray',
}

export function EscalationsPage() {
  const [escalations, setEscalations] = useState<Escalation[]>([])

  const fetch = async () => {
    try {
      const r = await api.get('/escalations', { params: { limit: 50 } })
      setEscalations(r.data)
    } catch { toast.error('Failed to load escalations') }
  }

  useEffect(() => { fetch() }, [])

  const acknowledge = async (id: string) => {
    try {
      await api.patch(`/escalations/${id}/acknowledge`)
      toast.success('Acknowledged')
      fetch()
    } catch { toast.error('Failed') }
  }

  const resolve = async (id: string) => {
    const notes = window.prompt('Resolution notes (optional):')
    try {
      await api.patch(`/escalations/${id}/resolve`, { notes })
      toast.success('Resolved')
      fetch()
    } catch { toast.error('Failed') }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Escalations</h1>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Type', 'Entity', 'Level', 'Status', 'Created', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {escalations.map(esc => (
              <tr key={esc.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <Badge label={esc.type.replace(/_/g, ' ')} color={typeColor[esc.type] ?? 'gray'} />
                </td>
                <td className="px-4 py-3 text-gray-600">{esc.source_entity} / {esc.source_id.slice(0, 8)}…</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                    L{esc.current_level}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge label={esc.status} color={statusColor[esc.status] ?? 'gray'} />
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(esc.created_at).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    {esc.status === 'open' && (
                      <Button size="sm" variant="secondary" onClick={() => acknowledge(esc.id)}>Acknowledge</Button>
                    )}
                    {esc.status !== 'resolved' && (
                      <Button size="sm" variant="primary" onClick={() => resolve(esc.id)}>Resolve</Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {escalations.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No escalations</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
