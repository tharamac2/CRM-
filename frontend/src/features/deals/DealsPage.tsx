import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import api from '../../utils/api'
import type { Deal, Paginated } from '../../types'
import { Badge, dealStageColor } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useForm } from 'react-hook-form'

const STAGES = ['prospecting', 'qualification', 'proposal', 'negotiation', 'closed_won', 'closed_lost']

export function DealsPage() {
  const [data, setData] = useState<Paginated<Deal>>({ items: [], total_count: 0, has_next: false })
  const [page, setPage] = useState(1)
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, reset } = useForm<{ title: string; value: string; currency: string; expected_close: string; probability: string }>()

  const fetchDeals = async () => {
    try {
      const r = await api.get('/deals', { params: { page, limit: 20 } })
      setData(r.data)
    } catch { toast.error('Failed to load deals') }
  }

  useEffect(() => { fetchDeals() }, [page])

  const onSubmit = async (formData: { title: string; value: string; currency: string; expected_close: string; probability: string }) => {
    setLoading(true)
    try {
      await api.post('/deals', {
        title: formData.title,
        value: parseFloat(formData.value) || 0,
        currency: formData.currency || 'USD',
        expected_close: formData.expected_close || null,
        probability: formData.probability ? parseInt(formData.probability) : null,
      })
      toast.success('Deal created')
      setShowModal(false)
      reset()
      fetchDeals()
    } catch { toast.error('Failed to create deal') }
    finally { setLoading(false) }
  }

  const changeStage = async (id: string, stage: string) => {
    try {
      await api.patch(`/deals/${id}/stage`, { stage })
      toast.success('Stage updated')
      fetchDeals()
    } catch { toast.error('Failed to update stage') }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Deals</h1>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-1" /> New Deal</Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Title', 'Stage', 'Value', 'Close Date', 'Probability', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.items.map(deal => (
              <tr key={deal.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{deal.title}</td>
                <td className="px-4 py-3"><Badge label={deal.stage.replace('_', ' ')} color={dealStageColor[deal.stage]} /></td>
                <td className="px-4 py-3 text-gray-700">{deal.currency} {Number(deal.value).toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-500">{deal.expected_close ?? '—'}</td>
                <td className="px-4 py-3 text-gray-500">{deal.probability != null ? `${deal.probability}%` : '—'}</td>
                <td className="px-4 py-3">
                  <select value={deal.stage} onChange={e => changeStage(deal.id, e.target.value)} className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500">
                    {STAGES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No deals found</td></tr>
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

      <Modal open={showModal} onClose={() => { setShowModal(false); reset() }} title="New Deal">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input {...register('title')} required placeholder="Deal Title *" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <div className="flex gap-2">
            <input {...register('value')} type="number" placeholder="Value" className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <input {...register('currency')} placeholder="USD" defaultValue="USD" className="w-20 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <input {...register('expected_close')} type="date" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input {...register('probability')} type="number" min="0" max="100" placeholder="Win Probability %" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setShowModal(false); reset() }} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Create Deal</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
