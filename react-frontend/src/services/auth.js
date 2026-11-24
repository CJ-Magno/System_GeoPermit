import client from '../api/client'
import { delay } from '../mocks/delay'
import { mockUsers, MOCK_CREDENTIALS } from '../mocks/auth'

const USE_MOCK = false

export const authService = {
  async login(email, password) {
    if (USE_MOCK) {
      await delay(600)
      const cred = MOCK_CREDENTIALS[email]
      if (!cred || cred.password !== password) throw { response: { data: { message: 'Invalid credentials.' }, status: 401 } }
      const user = mockUsers.find(u => u.user_id === cred.user_id)
      return { token: `mock-token-${user.user_id}`, user }
    }
    const res = await client.post('/auth/login', { email, password })
    return res.data
  },
  async logout() {
    if (USE_MOCK) { await delay(200); return }
    await client.post('/auth/logout')
  },
  async me() {
    if (USE_MOCK) { await delay(200); return null }
    const res = await client.get('/auth/me')
    return res.data
  },
  async register(data) {
    const res = await client.post('/auth/register', data)
    return res.data
  },
  async forgotPassword(email) {
    const res = await client.post('/auth/forgot-password', { email })
    return res.data
  },
  async resetPassword(data) {
    const res = await client.post('/auth/reset-password', data)
    return res.data
  },
  async googleLogin(accessToken) {
    const res = await client.post('/auth/google', { access_token: accessToken })
    return res.data
  },

  async updateProfile(data) {
    const res = await client.put('/auth/profile', data)
    return res.data
  },
  async changePassword(data) {
    const res = await client.post('/auth/change-password', data)
    return res.data
  },
}
