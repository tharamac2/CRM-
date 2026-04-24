import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import api from '../../utils/api'
import type { User } from '../../types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useForm } from 'react-hook-form'

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, reset } = useForm<{
    email: string; full_name: string; password: string
    phone: string; role_id: string; hierarchy_level: string; manager_id: string
  }>()

  const fetchUsers = async () => {
    try {
      const r = await api.get('/users', { params: { limit: 100 } })
      setUsers(r.data)
    } catch { toast.error('Failed to load users') }
  }

  useEffect(() => { fetchUsers() }, [])

  const onSubmit = async (formData: {
    email: string; full_name: string; password: string
    phone: string; role_id: string; hierarchy_level: string; manager_id: string
  }) => {
    setLoading(true)
    try {
      await api.post('/users', {
        ...formData,
        hierarchy_level: parseInt(formData.hierarchy_level),
        phone: formData.phone || null,
        manager_id: formData.manager_id || null,
      })
      toast.success('User created')
      setShowModal(false)
      reset()
      fetchUsers()
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Failed to create user')
    } finally { setLoading(false) }
  }

  const toggleStatus = async (u: User) => {
    const newStatus = u.status === 'active' ? 'suspended' : 'active'
    try {
      await api.patch(`/users/${u.id}/status`, { status: newStatus })
      toast.success(`User ${newStatus}`)
      fetchUsers()
    } catch { toast.error('Failed') }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Users</h1>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-1" /> Add User</Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Name', 'Email', 'Level', 'Status', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {users.map(u => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{u.full_name}</td>
                <td className="px-4 py-3 text-gray-600">{u.email}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">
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
              <tr><td colSpan={5} className="px-4 py-12 text-center text-gray-400">No users found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => { setShowModal(false); reset() }} title="New User">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input {...register('full_name')} required placeholder="Full Name *"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('email')} required type="email" placeholder="Email *"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('password')} required type="password" placeholder="Password *"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('phone')} placeholder="Phone"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <select {...register('hierarchy_level')} required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Hierarchy Level *</option>
            <option value="1">Level 1 — BDE / Telecaller</option>
            <option value="2">Level 2 — BDM / Team Lead</option>
            <option value="3">Level 3 — Operations Manager</option>
            <option value="4">Level 4 — Executive / Admin</option>
          </select>
          <input {...register('role_id')} required placeholder="Role ID *"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('manager_id')} placeholder="Manager ID (optional)"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setShowModal(false); reset() }} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Create User</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
