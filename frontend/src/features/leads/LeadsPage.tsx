import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Search } from 'lucide-react'
import api from '../../utils/api'
import type { Lead, Paginated } from '../../types'
import { Badge, leadStatusColor } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useForm } from 'react-hook-form'

const SOURCES = ['web', 'call', 'referral', 'field', 'other']
const STATUSES = ['hot', 'warm', 'cold', 'converted', 'lost']

export function LeadsPage() {
  const [data, setData] = useState<Paginated<Lead>>({ items: [], total_count: 0, has_next: false })
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, reset } = useForm<{
    contact_name: string; company_name: string; email: string; phone: string; source: string; notes: string
  }>()

  const fetchLeads = async () => {
    try {
      const params: Record<string, unknown> = { page, limit: 20 }
      if (statusFilter) params.status = statusFilter
      const r = await api.get('/leads', { params })
      setData(r.data)
    } catch { toast.error('Failed to load leads') }
  }

  useEffect(() => { fetchLeads() }, [page, statusFilter])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!search.trim()) return fetchLeads()
    try {
      const r = await api.get('/leads/search', { params: { q: search } })
      setData({ items: r.data, total_count: r.data.length, has_next: false })
    } catch { toast.error('Search failed') }
  }

  const onSubmit = async (formData: { contact_name: string; company_name: string; email: string; phone: string; source: string; notes: string }) => {
    setLoading(true)
    try {
      await api.post('/leads', formData)
      toast.success('Lead created')
      setShowModal(false)
      reset()
      fetchLeads()
    } catch { toast.error('Failed to create lead') }
    finally { setLoading(false) }
  }

  const changeStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/leads/${id}/status`, { status })
      toast.success('Status updated')
      fetchLeads()
    } catch { toast.error('Failed to update status') }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-1" /> Add Lead</Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search leads..." className="pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <Button type="submit" variant="secondary" size="sm">Search</Button>
        </form>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1) }} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Contact', 'Company', 'Source', 'Status', 'Follow-up', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.items.map(lead => (
              <tr key={lead.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{lead.contact_name}</p>
                  <p className="text-gray-400 text-xs">{lead.email}</p>
                </td>
                <td className="px-4 py-3 text-gray-600">{lead.company_name ?? '—'}</td>
                <td className="px-4 py-3 text-gray-600 capitalize">{lead.source}</td>
                <td className="px-4 py-3">
                  <Badge label={lead.status} color={leadStatusColor[lead.status]} />
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {lead.next_follow_up ? new Date(lead.next_follow_up).toLocaleDateString() : '—'}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={lead.status}
                    onChange={e => changeStatus(lead.id, e.target.value)}
                    className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No leads found</td></tr>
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

      <Modal open={showModal} onClose={() => { setShowModal(false); reset() }} title="New Lead">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input {...register('contact_name')} required placeholder="Contact Name *" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('company_name')} placeholder="Company Name" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('email')} type="email" placeholder="Email" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('phone')} placeholder="Phone" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <select {...register('source')} required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Source *</option>
            {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <textarea {...register('notes')} placeholder="Notes" rows={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setShowModal(false); reset() }} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Create Lead</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
