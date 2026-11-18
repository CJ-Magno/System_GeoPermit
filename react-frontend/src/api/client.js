import axios from 'axios'

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/api$/, '/api/v1') || 'http://127.0.0.1:8000/api/v1'

const client = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('geopermit_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (res) => {
    // Unwrap ApiResponse envelope { success, data, message } so res.data is always the payload
    if (res.data && typeof res.data === 'object' && 'success' in res.data) {
      res.data = res.data.data
    }
    return res
  },
  async (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('auth/login')) {
      // Blob responses need to be parsed to check if it's really a 401 JSON
      if (err.config?.responseType === 'blob' && err.response.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          if (json.success === false) {
            localStorage.removeItem('geopermit_token')
            localStorage.removeItem('geopermit_user')
            window.location.href = '/login'
          }
        } catch { /* not JSON — ignore */ }
      } else {
        localStorage.removeItem('geopermit_token')
        localStorage.removeItem('geopermit_user')
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  },
)

export default client
