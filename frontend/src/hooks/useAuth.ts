import { useSelector, useDispatch } from 'react-redux'
import type { RootState, AppDispatch } from '../store'
import { setCredentials, setUser, logout } from '../store/authSlice'
import api from '../utils/api'

export function useAuth() {
  const dispatch = useDispatch<AppDispatch>()
  const auth = useSelector((s: RootState) => s.auth)

  const login = async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password })
    dispatch(setCredentials(data))
    const me = await api.get('/auth/me')
    dispatch(setUser(me.data))
    return me.data
  }

  const fetchMe = async () => {
    const { data } = await api.get('/auth/me')
    dispatch(setUser(data))
    return data
  }

  const doLogout = async () => {
    try { await api.post('/auth/logout') } catch { /* ignore */ }
    dispatch(logout())
  }

  return { ...auth, login, fetchMe, logout: doLogout }
}
