export interface User {
  id: string
  email: string
  full_name: string
  phone?: string
  avatar_url?: string
  role_id: string
  hierarchy_level: number
  manager_id?: string
  status: string
  created_at: string
  role?: Role
}

export interface Role {
  id: string
  name: string
  hierarchy_level: number
  permissions: Record<string, unknown>
}

export interface Lead {
  id: string
  company_name?: string
  contact_name: string
  email?: string
  phone?: string
  source: string
  status: 'hot' | 'warm' | 'cold' | 'converted' | 'lost'
  assigned_to?: string
  created_by?: string
  next_follow_up?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface Deal {
  id: string
  lead_id?: string
  title: string
  stage: 'prospecting' | 'qualification' | 'proposal' | 'negotiation' | 'closed_won' | 'closed_lost'
  value: number
  currency: string
  expected_close?: string
  owner_id?: string
  probability?: number
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  title: string
  description?: string
  assigned_to: string
  assigned_by: string
  due_date: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'pending' | 'in_progress' | 'completed' | 'overdue'
  related_lead_id?: string
  related_deal_id?: string
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  sender_id: string
  recipient_id?: string
  channel_id?: string
  content: string
  tag: 'general' | 'issue' | 'idea' | 'escalation'
  priority: 'normal' | 'high' | 'critical'
  status: string
  requires_approval: number
  approved_by?: string
  parent_message_id?: string
  created_at: string
}

export interface Channel {
  id: string
  name: string
  description?: string
  type: string
  created_by: string
  min_level_to_post: number
  is_active: number
  created_at: string
}

export interface Escalation {
  id: string
  type: string
  source_entity: string
  source_id: string
  current_level: number
  escalated_to?: string
  escalated_from?: string
  status: 'open' | 'acknowledged' | 'resolved'
  resolved_at?: string
  notes?: string
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  title: string
  body: string
  type: string
  is_read: number
  link_entity_type?: string
  link_entity_id?: string
  created_at: string
}

export interface Paginated<T> {
  items: T[]
  total_count: number
  has_next: boolean
}

export interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
}
