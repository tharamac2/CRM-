import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import api from '../../utils/api'
import type { Task, Paginated } from '../../types'
import { Badge, taskPriorityColor } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useForm } from 'react-hook-form'
import { useAuth } from '../../hooks/useAuth'

const STATUSES = ['pending', 'in_progress', 'completed', 'overdue']
const PRIORITIES = ['low', 'medium', 'high', 'urgent']

const statusColor: Record<string, 'gray' | 'blue' | 'green' | 'red'> = {
  pending: 'gray', in_progress: 'blue', completed: 'green', overdue: 'red',
}

export function TasksPage() {
  const { user } = useAuth()
  const [data, setData] = useState<Paginated<Task>>({ items: [], total_count: 0, has_next: false })
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, reset } = useForm<{
    title: string; description: string; assigned_to: string; due_date: string; priority: string
  }>()

  const fetchTasks = async () => {
    try {
      const params: Record<string, unknown> = { page, limit: 20 }
      if (statusFilter) params.status = statusFilter
      const r = await api.get('/tasks', { params })
      setData(r.data)
    } catch { toast.error('Failed to load tasks') }
  }

  useEffect(() => { fetchTasks() }, [page, statusFilter])

  const onSubmit = async (formData: { title: string; description: string; assigned_to: string; due_date: string; priority: string }) => {
    setLoading(true)
    try {
      await api.post('/tasks', {
        ...formData,
        assigned_to: formData.assigned_to || user?.id,
        due_date: new Date(formData.due_date).toISOString(),
      })
      toast.success('Task created')
      setShowModal(false)
      reset()
      fetchTasks()
    } catch { toast.error('Failed to create task') }
    finally { setLoading(false) }
  }

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/tasks/${id}/status`, { status })
      toast.success('Status updated')
      fetchTasks()
    } catch { toast.error('Failed to update status') }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
        {(user?.hierarchy_level ?? 0) >= 2 && (
          <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-1" /> New Task</Button>
        )}
      </div>

      <div className="flex gap-3">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1) }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Title', 'Priority', 'Status', 'Due Date', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.items.map(task => (
              <tr key={task.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{task.title}</p>
                  {task.description && <p className="text-xs text-gray-400 truncate max-w-xs">{task.description}</p>}
                </td>
                <td className="px-4 py-3"><Badge label={task.priority} color={taskPriorityColor[task.priority]} /></td>
                <td className="px-4 py-3"><Badge label={task.status.replace('_', ' ')} color={statusColor[task.status] ?? 'gray'} /></td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(task.due_date).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <select value={task.status} onChange={e => updateStatus(task.id, e.target.value)}
                    className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500">
                    {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-gray-400">No tasks found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Total: {data.total_count}</p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
          <Button variant="secondary" size="sm" disabled={!data.has_next} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>

      <Modal open={showModal} onClose={() => { setShowModal(false); reset() }} title="New Task">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input {...register('title')} required placeholder="Task Title *"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <textarea {...register('description')} placeholder="Description" rows={2}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          <input {...register('assigned_to')} placeholder={`Assign to User ID (default: you)`}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('due_date')} type="datetime-local" required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <select {...register('priority')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setShowModal(false); reset() }} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Create Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
