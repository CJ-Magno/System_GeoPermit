import client from '../api/client'
import { delay } from '../mocks/delay'
import { mockUsers, MOCK_CREDENTIALS } from '../mocks/auth'

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const authService = {
  async login(email, password) {
    if (USE_MOCK) {
      await delay(600)
      const cred = MOCK_CREDENTIALS[email]
      if (!cred || cred.password !== password) throw { response: { data: { message: 'Invalid credentials.' }, status: 401 } }
      const user = mockUsers.find(u => u.user_id === cred.user_id)
      return { token: `mock-token-${user.user_id}`, user }
    }
    const res = await client.post('/login', { email, password })
    return res.data
  },
  async logout() {
    if (USE_MOCK) { await delay(200); return }
    await client.post('/logout')
  },
  async me() {
    if (USE_MOCK) { await delay(200); return null }
    const res = await client.get('/me')
    return res.data
  },
  async forgotPassword(email) {
    if (USE_MOCK) {
      await delay(800)
      return { message: 'If this email is registered, a password reset link has been sent.' }
    }
    const res = await client.post('/forgot-password', { email })
    return res.data
  },
  async register({ first_name, last_name, email, password, role_id }) {
    if (USE_MOCK) {
      await delay(800)
      const exists = mockUsers.find(u => u.email === email)
      if (exists) throw { response: { status: 422, data: { errors: { email: ['This email is already registered.'] } } } }
      const roleMap = { 1: 'System Administrator', 2: 'MEO Personnel', 3: 'MEO Management' }
      const newUser = {
        user_id: Date.now(),
        role_id: Number(role_id),
        role_name: roleMap[role_id] || 'MEO Personnel',
        first_name, last_name, email,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      mockUsers.push(newUser)
      MOCK_CREDENTIALS[email] = { password, user_id: newUser.user_id }
      return { token: `mock-token-${newUser.user_id}`, user: newUser }
    }
    const res = await client.post('/register', { first_name, last_name, email, password, role_id })
    return res.data
  },
}
