import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, AlertTriangle, CheckCircle, Clock, ChevronDown } from 'lucide-react'
import api from '../../utils/api'
import type { Escalation, User } from '../../types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { KPICard } from '../../components/ui/Card'
import { useAuth } from '../../hooks/useAuth'
import { useForm } from 'react-hook-form'

const statusColor: Record<string, 'red' | 'yellow' | 'green'> = {
  open: 'red', acknowledged: 'yellow', resolved: 'green',
}
const typeColor: Record<string, 'orange' | 'red' | 'blue' | 'gray' | 'purple'> = {
  missed_followup: 'orange',
  pending_complaint: 'red',
  overdue_task: 'blue',
  manual: 'purple',
}
const typeLabel: Record<string, string> = {
  missed_followup: 'Missed Follow-up',
  pending_complaint: 'Pending Complaint',
  overdue_task: 'Overdue Task',
  manual: 'Manual',
}

interface Stats { open: number; total: number; by_type: Record<string, Record<string, number>> }

interface FormData { notes: string; escalated_to: string; type: string }

export function EscalationsPage() {
  const { user } = useAuth()
  const [escalations, setEscalations] = useState<Escalation[]>([])
  const [stats, setStats] = useState<Stats>({ open: 0, total: 0, by_type: {} })
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showResolve, setShowResolve] = useState<string | null>(null)
  const [resolveNote, setResolveNote] = useState('')
  const [creating, setCreating] = useState(false)

  const { register, handleSubmit, reset } = useForm<FormData>({
    defaultValues: { notes: '', escalated_to: '', type: 'manual' }
  })

  const fetchAll = async () => {
    try {
      const params: Record<string, string> = {}
      if (statusFilter) params.status = statusFilter
      const [escRes, statsRes] = await Promise.all([
        api.get('/escalations', { params }),
        api.get('/escalations/stats'),
      ])
      setEscalations(escRes.data)
      setStats(statsRes.data)
    } catch { toast.error('Failed to load escalations') }
  }

  const fetchUsers = async () => {
    try {
      const r = await api.get('/users', { params: { limit: 100 } })
      setAllUsers(r.data)
    } catch { /* ignore */ }
  }

  useEffect(() => {
    fetchAll()
    fetchUsers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter])

  const getUserName = (id?: string) => {
    if (!id) return '—'
    const u = allUsers.find(u => u.id === id)
    return u ? u.full_name : id.slice(0, 8) + '…'
  }

  const acknowledge = async (id: string) => {
    try {
      await api.patch(`/escalations/${id}/acknowledge`)
      toast.success('Acknowledged')
      fetchAll()
    } catch { toast.error('Failed') }
  }

  const resolve = async (id: string) => {
    try {
      await api.patch(`/escalations/${id}/resolve`, { notes: resolveNote })
      toast.success('Escalation resolved')
      setShowResolve(null)
      setResolveNote('')
      fetchAll()
    } catch { toast.error('Failed to resolve') }
  }

  const onCreate = async (formData: FormData) => {
    setCreating(true)
    try {
      await api.post('/escalations', {
        type: formData.type,
        source_entity: 'manual',
        source_id: 'manual',
        escalated_to: formData.escalated_to || null,
        notes: formData.notes || null,
        current_level: user?.hierarchy_level ?? 1,
      })
      toast.success('Escalation raised')
      setShowCreate(false)
      reset()
      fetchAll()
    } catch { toast.error('Failed to raise escalation') }
    finally { setCreating(false) }
  }

  const resolvedCount = escalations.filter(e => e.status === 'resolved').length
  const acknowledgedCount = escalations.filter(e => e.status === 'acknowledged').length

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Escalations</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track and resolve issues escalated through the hierarchy</p>
        </div>
        <Button onClick={() => { setShowCreate(true); reset() }}>
          <Plus size={16} className="mr-1.5" /> Raise Escalation
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KPICard label="Total" value={stats.total} />
        <KPICard label="Open" value={stats.open} sub="Needs attention" />
        <KPICard label="Acknowledged" value={acknowledgedCount} sub="Being handled" />
        <KPICard label="Resolved" value={resolvedCount} sub="Closed" />
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <div className="relative">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="appearance-none border border-gray-300 rounded-lg pl-3 pr-8 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
          <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Type', 'Escalated By', 'Escalated To', 'Level', 'Status', 'Created', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {escalations.map(esc => (
              <tr key={esc.id} className={`hover:bg-gray-50 transition-colors ${esc.status === 'open' ? 'bg-red-50/30' : ''}`}>
                <td className="px-4 py-3">
                  <Badge label={typeLabel[esc.type] ?? esc.type} color={typeColor[esc.type] ?? 'gray'} />
                  {esc.notes && (
                    <p className="text-xs text-gray-400 mt-1 max-w-xs truncate">{esc.notes}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-xs font-bold">
                      {getUserName(esc.escalated_from ?? undefined).charAt(0)}
                    </div>
                    <span className="text-gray-700 text-xs">{getUserName(esc.escalated_from ?? undefined)}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 text-xs font-bold">
                      {getUserName(esc.escalated_to ?? undefined).charAt(0)}
                    </div>
                    <span className="text-gray-700 text-xs">{getUserName(esc.escalated_to ?? undefined)}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">
                    L{esc.current_level}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    {esc.status === 'open' && <AlertTriangle size={13} className="text-red-500" />}
                    {esc.status === 'acknowledged' && <Clock size={13} className="text-yellow-500" />}
                    {esc.status === 'resolved' && <CheckCircle size={13} className="text-green-500" />}
                    <Badge label={esc.status} color={statusColor[esc.status] ?? 'gray'} />
                  </div>
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(esc.created_at).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric'
                  })}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5 flex-wrap">
                    {esc.status === 'open' && (
                      <Button size="sm" variant="secondary" onClick={() => acknowledge(esc.id)}>
                        Acknowledge
                      </Button>
                    )}
                    {esc.status !== 'resolved' && (
                      <Button size="sm" variant="primary" onClick={() => { setShowResolve(esc.id); setResolveNote('') }}>
                        Resolve
                      </Button>
                    )}
                    {esc.status === 'resolved' && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <CheckCircle size={12} /> Done
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {escalations.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center">
                  <AlertTriangle size={32} className="text-gray-200 mx-auto mb-3" />
                  <p className="text-gray-400 font-medium">No escalations</p>
                  <p className="text-gray-300 text-xs mt-1">
                    {statusFilter ? `No ${statusFilter} escalations` : 'All clear! No active escalations.'}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Create Escalation Modal ── */}
      <Modal open={showCreate} onClose={() => { setShowCreate(false); reset() }} title="Raise Escalation">
        <form onSubmit={handleSubmit(onCreate)} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Type *</label>
            <div className="relative">
              <select {...register('type')} className="w-full appearance-none border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="manual">Manual Escalation</option>
                <option value="missed_followup">Missed Follow-up</option>
                <option value="pending_complaint">Pending Complaint</option>
                <option value="overdue_task">Overdue Task</option>
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Escalate To</label>
            <div className="relative">
              <select {...register('escalated_to')} className="w-full appearance-none border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="">Auto (my manager)</option>
                {allUsers
                  .filter(u => u.hierarchy_level > (user?.hierarchy_level ?? 1) && u.status === 'active')
                  .map(u => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} — L{u.hierarchy_level}
                    </option>
                  ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
            <p className="text-xs text-gray-400 mt-1">Leave blank to send to your direct manager</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Details / Reason</label>
            <textarea {...register('notes')} rows={3} placeholder="Describe what needs to be escalated and why…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>

          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => { setShowCreate(false); reset() }} className="flex-1">Cancel</Button>
            <Button type="submit" loading={creating} className="flex-1">
              <AlertTriangle size={14} className="mr-1" /> Raise Escalation
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Resolve Modal ── */}
      <Modal open={!!showResolve} onClose={() => { setShowResolve(null); setResolveNote('') }} title="Resolve Escalation">
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Resolution Notes</label>
            <textarea
              value={resolveNote}
              onChange={e => setResolveNote(e.target.value)}
              rows={4}
              placeholder="Describe how this was resolved…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <Button variant="secondary" onClick={() => { setShowResolve(null); setResolveNote('') }} className="flex-1">Cancel</Button>
            <Button onClick={() => showResolve && resolve(showResolve)} className="flex-1">
              <CheckCircle size={14} className="mr-1" /> Mark Resolved
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
