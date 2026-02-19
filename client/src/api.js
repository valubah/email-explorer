// Central API configuration — uses env variable for local and production
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export default API_URL;
