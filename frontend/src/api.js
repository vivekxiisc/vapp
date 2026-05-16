import axios from 'axios'

// In production, use the full backend URL from env variable
// In development, use proxy (relative /api)
const baseURL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL + '/api'
  : '/api'

const api = axios.create({ baseURL })

// Add auth token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pixora_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('pixora_token')
      localStorage.removeItem('pixora_user')
      window.location.href = '/sign-in'
    }
    return Promise.reject(error)
  }
)

export default api
