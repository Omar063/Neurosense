import axios, { type InternalAxiosRequestConfig, type AxiosResponse, type AxiosError } from 'axios';
import { BASE as baseURL } from './dbApi';

const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token for secure endpoints
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Assuming you store the JWT token in localStorage upon login
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle global errors (e.g., Token expiration)
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    if (error.response && error.response.status === 401) {
       // Token expired or Unauthorized - redirect to login
       localStorage.removeItem('auth_token');
       window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;

// Helper API Service Object to organize your endpoints
export const BackendAPI = {
   // --- Auth ---
   login: (credentials: any) => apiClient.post('/auth/login', credentials),
   
   // --- Patients ---
   getPatients: () => apiClient.get('/patients'),
   getPatientById: (id: string) => apiClient.get(`/patients/${id}`),
   
   // --- Models & Inference ---
   // Example endpoint for Multi-Modal Alzheimer's Classification
   // FormData is used because you are sending files (DICOM, WAV)
   runAlzheimersClassification: (formData: FormData) => apiClient.post('/inference/alzheimers', formData, {
      headers: {
         'Content-Type': 'multipart/form-data'
      }
   }),

   // Example endpoint for Genotype multi-label classification
   runSnpPrediction: (genomicData: any) => apiClient.post('/inference/snp-predict', genomicData),
};
