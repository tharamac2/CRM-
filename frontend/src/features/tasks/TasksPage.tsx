import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, ChevronDown } from 'lucide-react'
import api from '../../utils/api'
import type { Task, User, Paginated } from '../../types'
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

interface FormData {
  title: string
  description: string
  assigned_to: string
  due_date: string
  priority: string
}

export function TasksPage() {
  const { user } = useAuth()
  const [data, setData] = useState<Paginated<Task>>({ items: [], total_count: 0, has_next: false })
  const [teamUsers, setTeamUsers] = useState<User[]>([])
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, reset } = useForm<FormData>({
    defaultValues: { title: '', description: '', assigned_to: '', due_date: '', priority: 'medium' }
  })

  const fetchTasks = async () => {
    try {
      const params: Record<string, unknown> = { page, limit: 20 }
      if (statusFilter) params.status = statusFilter
      const r = await api.get('/tasks', { params })
      setData(r.data)
    } catch { toast.error('Failed to load tasks') }
  }

  const fetchTeamUsers = async () => {
    try {
      // L2+ can see their team to assign tasks
      if ((user?.hierarchy_level ?? 0) >= 2) {
        const r = await api.get('/users', { params: { limit: 100 } })
        setTeamUsers(r.data)
      }
    } catch { /* silently ignore */ }
  }

  useEffect(() => {
    fetchTasks()
    fetchTeamUsers()
  }, [page, statusFilter, user])

  const openModal = () => {
    reset()
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    reset()
  }

  const onSubmit = async (formData: FormData) => {
    if (!formData.assigned_to) {
      toast.error('Please select who to assign this task to')
      return
    }
    if (!formData.due_date) {
      toast.error('Please set a due date')
      return
    }

    setLoading(true)
    try {
      await api.post('/tasks', {
        title: formData.title,
        description: formData.description || null,
        assigned_to: formData.assigned_to,
        due_date: new Date(formData.due_date).toISOString(),
        priority: formData.priority,
      })
      toast.success('Task created successfully')
      closeModal()
      fetchTasks()
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Failed to create task')
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      await api.patch(`/tasks/${id}/status`, { status: newStatus })
      toast.success('Status updated')
      fetchTasks()
    } catch { toast.error('Failed to update status') }
  }

  // Find user name by ID for display
  const getUserName = (userId: string) => {
    const u = teamUsers.find(u => u.id === userId)
    return u ? u.full_name : userId.slice(0, 8) + '…'
  }

  const isOverdue = (task: Task) =>
    task.status !== 'completed' && new Date(task.due_date) < new Date()

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
          <p className="text-sm text-gray-500 mt-0.5">{data.total_count} total tasks</p>
        </div>
        {(user?.hierarchy_level ?? 0) >= 2 && (
          <Button onClick={openModal}>
            <Plus size={16} className="mr-1.5" /> New Task
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex gap-3">
        <div className="relative">
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1) }}
            className="appearance-none border border-gray-300 rounded-lg pl-3 pr-8 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Tasks table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Title', 'Assigned To', 'Priority', 'Status', 'Due Date', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.items.map(task => (
              <tr key={task.id} className={`hover:bg-gray-50 transition-colors ${isOverdue(task) ? 'bg-red-50' : ''}`}>
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{task.title}</p>
                  {task.description && (
                    <p className="text-xs text-gray-400 truncate max-w-xs mt-0.5">{task.description}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold flex-shrink-0">
                      {getUserName(task.assigned_to).charAt(0).toUpperCase()}
                    </div>
                    <span className="text-gray-700 text-xs">{getUserName(task.assigned_to)}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge label={task.priority} color={taskPriorityColor[task.priority]} />
                </td>
                <td className="px-4 py-3">
                  <Badge
                    label={task.status.replace('_', ' ')}
                    color={statusColor[task.status] ?? 'gray'}
                  />
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs ${isOverdue(task) ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                    {new Date(task.due_date).toLocaleString('en-IN', {
                      day: '2-digit', month: 'short', year: 'numeric',
                      hour: '2-digit', minute: '2-digit'
                    })}
                  </span>
                  {isOverdue(task) && <span className="block text-xs text-red-500">Overdue</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="relative">
                    <select
                      value={task.status}
                      onChange={e => updateStatus(task.id, e.target.value)}
                      className="appearance-none text-xs border border-gray-300 rounded-lg pl-2 pr-6 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                    >
                      {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                    <ChevronDown size={12} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  </div>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-16 text-center text-gray-400">
                  No tasks found. {(user?.hierarchy_level ?? 0) >= 2 ? 'Click "+ New Task" to create one.' : ''}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Total: {data.total_count}</p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
          <Button variant="secondary" size="sm" disabled={!data.has_next} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>

      {/* Create Task Modal */}
      <Modal open={showModal} onClose={closeModal} title="New Task">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Task Title *</label>
            <input
              {...register('title')}
              required
              placeholder="e.g. Call Tamil regarding website quote"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
            <textarea
              {...register('description')}
              placeholder="Additional details about this task…"
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Assign To — dropdown of real users */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Assign To *</label>
            <div className="relative">
              <select
                {...register('assigned_to')}
                required
                className="w-full appearance-none border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select team member…</option>
                {teamUsers
                  .filter(u => u.status === 'active')
                  .sort((a, b) => a.full_name.localeCompare(b.full_name))
                  .map(u => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} — L{u.hierarchy_level} ({u.email})
                    </option>
                  ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Due Date & Time *</label>
            <input
              {...register('due_date')}
              type="datetime-local"
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Priority</label>
            <div className="relative">
              <select
                {...register('priority')}
                className="w-full appearance-none border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {PRIORITIES.map(p => (
                  <option key={p} value={p}>
                    {p === 'low' ? '⬇ Low' : p === 'medium' ? '➡ Medium' : p === 'high' ? '⬆ High' : '🚨 Urgent'}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div className="flex gap-2 pt-3 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" loading={loading} className="flex-1">
              Create Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
