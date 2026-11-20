import client from '../api/client'

export const systemLogService = {
  async list({ page = 1, per_page = 50, action, user_id } = {}) {
    const res = await client.get('/system-log', { params: { page, per_page, action, user_id } })
    return res.data
  },
}
