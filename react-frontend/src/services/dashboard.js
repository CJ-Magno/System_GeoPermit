import client from '../api/client'

export const dashboardService = {
  async stats() {
    const res = await client.get('/dashboard/stats')
    return res.data
  },
}
