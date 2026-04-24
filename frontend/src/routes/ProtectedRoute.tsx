import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { ReactNode, useEffect } from 'react'

interface Props {
  children: ReactNode
  minLevel?: number
}

export function ProtectedRoute({ children, minLevel = 1 }: Props) {
  const { isAuthenticated, user, fetchMe } = useAuth()

  useEffect(() => {
    if (isAuthenticated && !user) { fetchMe().catch(() => {}) }
  }, [isAuthenticated, user])

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user && user.hierarchy_level < minLevel) return <Navigate to="/dashboard" replace />

  return <>{children}</>
}
