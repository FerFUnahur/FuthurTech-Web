import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    const esLogin = url.startsWith('/auth/login') || url.startsWith('/auth/register')
    if (error.response?.status === 401 && !esLogin && localStorage.getItem('token')) {
      window.dispatchEvent(new Event('sesion-vencida'))
    }
    return Promise.reject(error)
  }
)

export default api