import axios from 'axios';

const API = axios.create({
  baseURL: 'http://192.168.1.108:5000/api'
});

let lastRefresh = Date.now();

// Add token to every request
API.interceptors.request.use(async (config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;

    // Refresh token every 3 minutes of activity
    if (Date.now() - lastRefresh > 3 * 60 * 1000 && !config.url.includes('/auth/refresh')) {
      try {
        const response = await axios.post('http://192.168.1.108:5000/api/auth/refresh', {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
        localStorage.setItem('token', response.data.token);
        config.headers.Authorization = `Bearer ${response.data.token}`;
        lastRefresh = Date.now();
      } catch (e) {
        // Token expired, will be caught by response interceptor
      }
    }
  }
  return config;
});

// Handle expired token
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default API;