import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, ChevronDown } from 'lucide-react'
import api from '../../utils/api'
import type { User, Role } from '../../types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useForm } from 'react-hook-form'

const LEVEL_LABELS: Record<number, string> = {
  1: 'Level 1 — BDE / Telecaller',
  2: 'Level 2 — BDM / Team Lead',
  3: 'Level 3 — Operations Manager',
  4: 'Level 4 — Executive / Admin',
}

interface FormData {
  full_name: string
  email: string
  password: string
  phone: string
  role_id: string
  manager_id: string
}

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)

  const { register, handleSubmit, reset, watch, setValue } = useForm<FormData>({
    defaultValues: { full_name: '', email: '', password: '', phone: '', role_id: '', manager_id: '' }
  })

  const watchedRoleId = watch('role_id')

  // Auto-derive selected role when role_id changes
  useEffect(() => {
    const role = roles.find(r => r.id === watchedRoleId) ?? null
    setSelectedRole(role)
  }, [watchedRoleId, roles])

  const fetchUsers = async () => {
    try {
      const r = await api.get('/users', { params: { limit: 100 } })
      setUsers(r.data)
    } catch { toast.error('Failed to load users') }
  }

  const fetchRoles = async () => {
    try {
      const r = await api.get('/roles')
      setRoles(r.data)
    } catch { toast.error('Failed to load roles') }
  }

  useEffect(() => {
    fetchUsers()
    fetchRoles()
  }, [])

  const openModal = () => {
    reset()
    setSelectedRole(null)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    reset()
    setSelectedRole(null)
  }

  const onSubmit = async (formData: FormData) => {
    if (!formData.role_id) { toast.error('Please select a role'); return }
    if (!selectedRole) { toast.error('Invalid role selected'); return }

    setLoading(true)
    try {
      await api.post('/users', {
        full_name: formData.full_name,
        email: formData.email,
        password: formData.password,
        phone: formData.phone || null,
        role_id: formData.role_id,
        hierarchy_level: selectedRole.hierarchy_level,
        manager_id: formData.manager_id || null,
      })
      toast.success(`User "${formData.full_name}" created successfully`)
      closeModal()
      fetchUsers()
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Failed to create user')
    } finally {
      setLoading(false)
    }
  }

  const toggleStatus = async (u: User) => {
    const newStatus = u.status === 'active' ? 'suspended' : 'active'
    try {
      await api.patch(`/users/${u.id}/status`, { status: newStatus })
      toast.success(`${u.full_name} ${newStatus}`)
      fetchUsers()
    } catch { toast.error('Failed to update status') }
  }

  // Group users by hierarchy level for display
  const sortedUsers = [...users].sort((a, b) => b.hierarchy_level - a.hierarchy_level)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users</h1>
          <p className="text-sm text-gray-500 mt-0.5">{users.length} total members</p>
        </div>
        <Button onClick={openModal}>
          <Plus size={16} className="mr-1.5" /> Add User
        </Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Name', 'Email', 'Phone', 'Role', 'Level', 'Status', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sortedUsers.map(u => (
              <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {u.full_name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-medium text-gray-900">{u.full_name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-gray-600">{u.email}</td>
                <td className="px-4 py-3 text-gray-500">{u.phone ?? '—'}</td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {roles.find(r => r.id === u.role_id)?.name ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                    u.hierarchy_level === 4 ? 'bg-purple-100 text-purple-700' :
                    u.hierarchy_level === 3 ? 'bg-orange-100 text-orange-700' :
                    u.hierarchy_level === 2 ? 'bg-blue-100 text-blue-700' :
                    'bg-green-100 text-green-700'
                  }`}>
                    L{u.hierarchy_level}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge
                    label={u.status}
                    color={u.status === 'active' ? 'green' : u.status === 'suspended' ? 'red' : 'gray'}
                  />
                </td>
                <td className="px-4 py-3">
                  <Button
                    size="sm"
                    variant={u.status === 'active' ? 'danger' : 'secondary'}
                    onClick={() => toggleStatus(u)}
                  >
                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-gray-400">
                  No users yet. Click "+ Add User" to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={closeModal} title="New User">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Full Name *</label>
            <input
              {...register('full_name')}
              required
              placeholder="e.g. Manoj Kumar"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email *</label>
            <input
              {...register('email')}
              required
              type="email"
              placeholder="manoj@company.com"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Password *</label>
            <input
              {...register('password')}
              required
              type="password"
              placeholder="Min. 8 characters"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Phone</label>
            <input
              {...register('phone')}
              type="tel"
              placeholder="e.g. 9445438846"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Role — dropdown populated from API */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Role *</label>
            <div className="relative">
              <select
                {...register('role_id')}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select a role…</option>
                {roles
                  .slice()
                  .sort((a, b) => a.hierarchy_level - b.hierarchy_level)
                  .map(role => (
                    <option key={role.id} value={role.id}>
                      {role.name} (Level {role.hierarchy_level})
                    </option>
                  ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
            {/* Show auto-detected hierarchy level */}
            {selectedRole && (
              <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                Hierarchy level will be set to <strong>Level {selectedRole.hierarchy_level}</strong> automatically
              </p>
            )}
          </div>

          {/* Manager — dropdown of existing users */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Reporting Manager</label>
            <div className="relative">
              <select
                {...register('manager_id')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">No manager (top-level)</option>
                {users
                  .filter(u => u.status === 'active')
                  .sort((a, b) => b.hierarchy_level - a.hierarchy_level)
                  .map(u => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} — L{u.hierarchy_level} ({u.email})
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
              Create User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
