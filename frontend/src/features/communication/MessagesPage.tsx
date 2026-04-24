import { useEffect, useState, useRef } from 'react'
import toast from 'react-hot-toast'
import { Send } from 'lucide-react'
import api from '../../utils/api'
import type { Message, Channel } from '../../types'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { useAuth } from '../../hooks/useAuth'

const TAGS = ['general', 'issue', 'idea', 'escalation']
const PRIORITIES = ['normal', 'high', 'critical']

const tagColor: Record<string, 'gray' | 'red' | 'blue' | 'orange'> = {
  general: 'gray', issue: 'red', idea: 'blue', escalation: 'orange',
}

export function MessagesPage() {
  const { user } = useAuth()
  const [channels, setChannels] = useState<Channel[]>([])
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [content, setContent] = useState('')
  const [tag, setTag] = useState('general')
  const [priority, setPriority] = useState('normal')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.get('/channels').then(r => setChannels(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!selectedChannel) return
    api.get('/messages', { params: { channel_id: selectedChannel, limit: 50 } })
      .then(r => setMessages(r.data.reverse?.() ?? r.data))
      .catch(() => toast.error('Failed to load messages'))
  }, [selectedChannel])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!content.trim() || !selectedChannel) return
    setSending(true)
    try {
      const r = await api.post('/messages', {
        content, channel_id: selectedChannel, tag, priority,
      })
      const newMsg: Message = r.data
      if (newMsg.requires_approval) {
        toast('Message queued for approval', { icon: '⏳' })
      } else {
        toast.success('Message sent')
        setMessages(prev => [...prev, newMsg])
      }
      setContent('')
    } catch { toast.error('Failed to send message') }
    finally { setSending(false) }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Channel list */}
      <div className="w-64 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800 text-sm">Channels</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {channels.map(ch => (
            <button
              key={ch.id}
              onClick={() => setSelectedChannel(ch.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                selectedChannel === ch.id
                  ? 'bg-blue-50 text-blue-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              # {ch.name}
            </button>
          ))}
          {channels.length === 0 && (
            <p className="text-xs text-gray-400 px-3 py-4">No channels yet</p>
          )}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
        {selectedChannel ? (
          <>
            <div className="p-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800 text-sm">
                # {channels.find(c => c.id === selectedChannel)?.name}
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map(msg => (
                <div key={msg.id} className={`flex gap-3 ${msg.sender_id === user?.id ? 'flex-row-reverse' : ''}`}>
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex-shrink-0 flex items-center justify-center text-blue-600 text-xs font-bold">
                    {msg.sender_id.slice(0, 2).toUpperCase()}
                  </div>
                  <div className={`max-w-sm ${msg.sender_id === user?.id ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                    <div className="flex items-center gap-2">
                      <Badge label={msg.tag} color={tagColor[msg.tag] ?? 'gray'} />
                      {msg.priority !== 'normal' && (
                        <Badge label={msg.priority} color={msg.priority === 'critical' ? 'red' : 'orange'} />
                      )}
                      {msg.requires_approval === 1 && !msg.approved_by && (
                        <Badge label="pending approval" color="yellow" />
                      )}
                    </div>
                    <div className={`px-4 py-2 rounded-2xl text-sm ${
                      msg.sender_id === user?.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {msg.content}
                    </div>
                    <span className="text-xs text-gray-400">
                      {new Date(msg.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
              {messages.length === 0 && (
                <p className="text-center text-gray-400 text-sm py-12">No messages yet. Say hello!</p>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="p-4 border-t border-gray-100">
              <div className="flex gap-2 mb-2">
                <select value={tag} onChange={e => setTag(e.target.value)}
                  className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500">
                  {TAGS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={priority} onChange={e => setPriority(e.target.value)}
                  className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500">
                  {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                  placeholder="Type a message…"
                  className="flex-1 border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button onClick={sendMessage} loading={sending} size="sm">
                  <Send size={16} />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-gray-400">Select a channel to start messaging</p>
          </div>
        )}
      </div>
    </div>
  )
}
