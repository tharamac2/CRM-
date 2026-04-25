import { useEffect, useState, useRef } from 'react'
import toast from 'react-hot-toast'
import { Send, Plus, Users, Hash, ChevronDown, X } from 'lucide-react'
import api from '../../utils/api'
import type { Message, Channel, User } from '../../types'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { useAuth } from '../../hooks/useAuth'
import { useForm } from 'react-hook-form'

const TAGS = ['general', 'issue', 'idea', 'escalation']
const PRIORITIES = ['normal', 'high', 'critical']
const CHANNEL_TYPES = ['team', 'department', 'cross_level', 'announcement']

const tagColor: Record<string, 'gray' | 'red' | 'blue' | 'orange'> = {
  general: 'gray', issue: 'red', idea: 'blue', escalation: 'orange',
}

export function MessagesPage() {
  const { user } = useAuth()
  const [channels, setChannels] = useState<Channel[]>([])
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [content, setContent] = useState('')
  const [tag, setTag] = useState('general')
  const [priority, setPriority] = useState('normal')
  const [sending, setSending] = useState(false)
  const [showCreateChannel, setShowCreateChannel] = useState(false)
  const [showAddMembers, setShowAddMembers] = useState(false)
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])
  const [creatingChannel, setCreatingChannel] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const { register, handleSubmit, reset } = useForm<{
    name: string; description: string; type: string
  }>({ defaultValues: { name: '', description: '', type: 'team' } })

  const fetchChannels = async () => {
    try {
      const r = await api.get('/channels')
      setChannels(r.data)
    } catch { /* ignore */ }
  }

  const fetchUsers = async () => {
    try {
      const r = await api.get('/users', { params: { limit: 100 } })
      setAllUsers(r.data)
    } catch { /* ignore */ }
  }

  const fetchMessages = async (channelId: string) => {
    try {
      const r = await api.get('/messages', { params: { channel_id: channelId, limit: 100 } })
      setMessages(r.data)
    } catch { toast.error('Failed to load messages') }
  }

  useEffect(() => {
    fetchChannels()
    fetchUsers()
  }, [])

  useEffect(() => {
    if (selectedChannel) fetchMessages(selectedChannel.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannel])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Auto-refresh messages every 5 seconds when a channel is open
  useEffect(() => {
    if (!selectedChannel) return
    const interval = setInterval(() => fetchMessages(selectedChannel.id), 5000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannel])

  const sendMessage = async () => {
    if (!content.trim() || !selectedChannel) return
    setSending(true)
    try {
      const r = await api.post('/messages', {
        content,
        channel_id: selectedChannel.id,
        tag,
        priority,
      })
      const newMsg: Message = r.data
      if (newMsg.requires_approval) {
        toast('Message queued for approval', { icon: '⏳' })
      } else {
        setMessages(prev => [...prev, newMsg])
      }
      setContent('')
    } catch { toast.error('Failed to send message') }
    finally { setSending(false) }
  }

  const onCreateChannel = async (formData: { name: string; description: string; type: string }) => {
    setCreatingChannel(true)
    try {
      const ch = await api.post('/channels', formData)
      toast.success(`Channel #${ch.data.name} created`)

      // Add selected members
      if (selectedMembers.length > 0) {
        await api.post(`/channels/${ch.data.id}/members`, { user_ids: selectedMembers })
      }

      setShowCreateChannel(false)
      reset()
      setSelectedMembers([])
      await fetchChannels()
      setSelectedChannel(ch.data)
    } catch { toast.error('Failed to create channel') }
    finally { setCreatingChannel(false) }
  }

  const addMembersToChannel = async () => {
    if (!selectedChannel || selectedMembers.length === 0) return
    try {
      const r = await api.post(`/channels/${selectedChannel.id}/members`, { user_ids: selectedMembers })
      toast.success(`Added ${r.data.added} member(s)`)
      setShowAddMembers(false)
      setSelectedMembers([])
    } catch { toast.error('Failed to add members') }
  }

  const toggleMember = (id: string) => {
    setSelectedMembers(prev =>
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    )
  }

  const getUserName = (id: string) => allUsers.find(u => u.id === id)?.full_name ?? id.slice(0, 8) + '…'

  const canCreateChannel = (user?.hierarchy_level ?? 0) >= 2
  const canManageMembers = (user?.hierarchy_level ?? 0) >= 2

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">

      {/* ── Sidebar ── */}
      <div className="w-64 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden flex-shrink-0">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800 text-sm flex items-center gap-1.5">
            <Hash size={14} /> Channels
          </h2>
          {canCreateChannel && (
            <button
              onClick={() => { setShowCreateChannel(true); setSelectedMembers([]) }}
              className="w-6 h-6 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors"
              title="Create channel"
            >
              <Plus size={14} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {channels.map(ch => (
            <button
              key={ch.id}
              onClick={() => setSelectedChannel(ch)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2 ${
                selectedChannel?.id === ch.id
                  ? 'bg-blue-50 text-blue-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Hash size={13} className="opacity-60 flex-shrink-0" />
              <span className="truncate">{ch.name}</span>
            </button>
          ))}
          {channels.length === 0 && (
            <div className="px-3 py-6 text-center">
              <Hash size={24} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs text-gray-400">No channels yet</p>
              {canCreateChannel && (
                <p className="text-xs text-blue-500 mt-1 cursor-pointer hover:underline" onClick={() => setShowCreateChannel(true)}>
                  Create the first one
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Chat Area ── */}
      <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden min-w-0">
        {selectedChannel ? (
          <>
            {/* Channel Header */}
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
              <div>
                <h2 className="font-semibold text-gray-800 text-sm flex items-center gap-1.5">
                  <Hash size={14} className="text-gray-400" />
                  {selectedChannel.name}
                </h2>
                {selectedChannel.description && (
                  <p className="text-xs text-gray-400 mt-0.5">{selectedChannel.description}</p>
                )}
              </div>
              {canManageMembers && (
                <button
                  onClick={() => { setShowAddMembers(true); setSelectedMembers([]) }}
                  className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                >
                  <Users size={13} /> Add Members
                </button>
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map(msg => {
                const isOwn = msg.sender_id === user?.id
                return (
                  <div key={msg.id} className={`flex gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex-shrink-0 flex items-center justify-center text-white text-xs font-bold">
                      {getUserName(msg.sender_id).charAt(0).toUpperCase()}
                    </div>
                    <div className={`max-w-sm flex flex-col gap-1 ${isOwn ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs text-gray-500">{getUserName(msg.sender_id)}</span>
                        <Badge label={msg.tag} color={tagColor[msg.tag] ?? 'gray'} />
                        {msg.priority !== 'normal' && (
                          <Badge label={msg.priority} color={msg.priority === 'critical' ? 'red' : 'orange'} />
                        )}
                        {msg.requires_approval === 1 && !msg.approved_by && (
                          <Badge label="pending approval" color="yellow" />
                        )}
                      </div>
                      <div className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed ${
                        isOwn
                          ? 'bg-blue-600 text-white rounded-tr-sm'
                          : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                      }`}>
                        {msg.content}
                      </div>
                      <span className="text-xs text-gray-400">
                        {new Date(msg.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                )
              })}
              {messages.length === 0 && (
                <div className="flex-1 flex items-center justify-center h-48">
                  <p className="text-gray-400 text-sm">No messages yet. Start the conversation!</p>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 border-t border-gray-100 flex-shrink-0">
              <div className="flex gap-2 mb-2">
                <div className="relative">
                  <select value={tag} onChange={e => setTag(e.target.value)}
                    className="appearance-none text-xs border border-gray-200 rounded-lg pl-2 pr-6 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white">
                    {TAGS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
                <div className="relative">
                  <select value={priority} onChange={e => setPriority(e.target.value)}
                    className="appearance-none text-xs border border-gray-200 rounded-lg pl-2 pr-6 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white">
                    {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder={`Message #${selectedChannel.name}…`}
                  className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button onClick={sendMessage} loading={sending} size="sm" className="px-3">
                  <Send size={16} />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center">
              <Hash size={28} className="text-blue-400" />
            </div>
            <div>
              <p className="text-gray-700 font-medium">Select a channel to start</p>
              <p className="text-sm text-gray-400 mt-1">
                {channels.length === 0
                  ? canCreateChannel
                    ? 'No channels yet — create one to get started'
                    : 'No channels available yet. Ask your manager to create one.'
                  : 'Pick a channel from the sidebar'}
              </p>
            </div>
            {canCreateChannel && channels.length === 0 && (
              <Button size="sm" onClick={() => setShowCreateChannel(true)}>
                <Plus size={14} className="mr-1" /> Create Channel
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ── Create Channel Modal ── */}
      <Modal open={showCreateChannel} onClose={() => { setShowCreateChannel(false); reset(); setSelectedMembers([]) }} title="Create Channel">
        <form onSubmit={handleSubmit(onCreateChannel)} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Channel Name *</label>
            <input {...register('name')} required placeholder="e.g. sales-team, general, announcements"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
            <input {...register('description')} placeholder="What is this channel for?"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
            <div className="relative">
              <select {...register('type')} className="w-full appearance-none border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                {CHANNEL_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Add Members</label>
            <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto divide-y divide-gray-50">
              {allUsers.filter(u => u.status === 'active').map(u => (
                <label key={u.id} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={selectedMembers.includes(u.id)} onChange={() => toggleMember(u.id)}
                    className="rounded text-blue-600" />
                  <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">
                    {u.full_name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-800 truncate">{u.full_name}</p>
                    <p className="text-xs text-gray-400">Level {u.hierarchy_level}</p>
                  </div>
                </label>
              ))}
            </div>
            {selectedMembers.length > 0 && (
              <p className="text-xs text-blue-600 mt-1">{selectedMembers.length} member(s) selected</p>
            )}
          </div>
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => { setShowCreateChannel(false); reset(); setSelectedMembers([]) }} className="flex-1">Cancel</Button>
            <Button type="submit" loading={creatingChannel} className="flex-1">Create Channel</Button>
          </div>
        </form>
      </Modal>

      {/* ── Add Members Modal ── */}
      <Modal open={showAddMembers} onClose={() => { setShowAddMembers(false); setSelectedMembers([]) }} title={`Add Members to #${selectedChannel?.name}`}>
        <div className="space-y-3">
          <div className="border border-gray-200 rounded-lg max-h-56 overflow-y-auto divide-y divide-gray-50">
            {allUsers.filter(u => u.status === 'active').map(u => (
              <label key={u.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 cursor-pointer">
                <input type="checkbox" checked={selectedMembers.includes(u.id)} onChange={() => toggleMember(u.id)}
                  className="rounded text-blue-600" />
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                  {u.full_name.charAt(0)}
                </div>
                <div>
                  <p className="text-sm text-gray-800">{u.full_name}</p>
                  <p className="text-xs text-gray-400">L{u.hierarchy_level} — {u.email}</p>
                </div>
              </label>
            ))}
          </div>
          {selectedMembers.length > 0 && (
            <p className="text-xs text-blue-600">{selectedMembers.length} member(s) selected</p>
          )}
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <Button variant="secondary" onClick={() => { setShowAddMembers(false); setSelectedMembers([]) }} className="flex-1">Cancel</Button>
            <Button onClick={addMembersToChannel} disabled={selectedMembers.length === 0} className="flex-1">
              <Users size={14} className="mr-1" /> Add Members
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
