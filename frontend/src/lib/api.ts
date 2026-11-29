import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { AnalyticsData, TokenResponse, User, Complaint, PaginatedResponse, DashboardStats, TeacherWorkload, DivisionAssignment, CategoryRouting, Evidence, InternalNote, StatusUpdate, Reassignment, ReviewRequest } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export const getEvidenceUrl = (filePath: string): string => {
  if (/^https?:\/\//i.test(filePath)) return filePath;
  const origin = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${origin}/${filePath.replace(/^\/+/, '')}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token management
let accessToken: string | null = localStorage.getItem('access_token');

export const setAuthToken = (token: string | null) => {
  accessToken = token;
  if (token) {
    localStorage.setItem('access_token', token);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    localStorage.removeItem('access_token');
    delete api.defaults.headers.common['Authorization'];
  }
};

// Initialize token on load
if (accessToken) {
  api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
}

// Request interceptor for adding token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (accessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for handling 401
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      setAuthToken(null);
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: async (email: string, password: string): Promise<TokenResponse> => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },

  register: async (data: {
    email: string;
    password: string;
    full_name: string;
    academic_year: string;
    division: string;
  }): Promise<User> => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },

  getMe: async (): Promise<User> => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  updateMe: async (data: Partial<User>): Promise<User> => {
    const response = await api.put('/auth/me', data);
    return response.data;
  },
};

// Complaints API
export const complaintsApi = {
  list: async (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    status?: string;
    category?: string;
    academic_year?: string;
    division?: string;
    scope?: 'assigned' | 'division';
  }): Promise<PaginatedResponse<Complaint>> => {
    const response = await api.get('/complaints', { params });
    return response.data;
  },

  get: async (id: number): Promise<Complaint> => {
    const response = await api.get(`/complaints/${id}`);
    return response.data;
  },

  create: async (formData: FormData): Promise<Complaint> => {
    const response = await api.post('/complaints', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  update: async (id: number, data: Partial<Complaint>): Promise<Complaint> => {
    const response = await api.put(`/complaints/${id}`, data);
    return response.data;
  },

  uploadEvidence: async (complaintId: number, file: File): Promise<Evidence> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(`/complaints/${complaintId}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  deleteEvidence: async (complaintId: number, evidenceId: number): Promise<void> => {
    await api.delete(`/complaints/${complaintId}/evidence/${evidenceId}`);
  },

  updateStatus: async (complaintId: number, data: {
    new_status: string;
    message?: string;
    is_visible_to_student?: boolean;
  }): Promise<Complaint> => {
    const response = await api.post(`/complaints/${complaintId}/status`, data);
    return response.data;
  },

  addInternalNote: async (complaintId: number, content: string): Promise<InternalNote> => {
    const response = await api.post(`/complaints/${complaintId}/notes`, { content });
    return response.data;
  },

  getInternalNotes: async (complaintId: number): Promise<InternalNote[]> => {
    const response = await api.get(`/complaints/${complaintId}/notes`);
    return response.data;
  },

  reassign: async (complaintId: number, data: { to_teacher_id: number; reason: string }): Promise<Reassignment> => {
    const response = await api.post(`/complaints/${complaintId}/reassign`, data);
    return response.data;
  },

  getReassignments: async (complaintId: number): Promise<Reassignment[]> => {
    const response = await api.get(`/complaints/${complaintId}/reassignments`);
    return response.data;
  },

  requestReview: async (complaintId: number, reason: string): Promise<ReviewRequest> => {
    const response = await api.post(`/complaints/${complaintId}/review`, { reason });
    return response.data;
  },

  getReviews: async (complaintId: number): Promise<ReviewRequest[]> => {
    const response = await api.get(`/complaints/${complaintId}/reviews`);
    return response.data;
  },

  decideReview: async (complaintId: number, reviewId: number, data: { status: 'approved' | 'rejected'; review_notes?: string }): Promise<ReviewRequest> => {
    const response = await api.put(`/complaints/${complaintId}/reviews/${reviewId}`, data);
    return response.data;
  },
};

// Users API
export const usersApi = {
  list: async (params?: { role?: string; is_active?: boolean }): Promise<User[]> => {
    const response = await api.get('/users', { params });
    return response.data;
  },

  create: async (data: {
    email: string;
    password: string;
    full_name: string;
    role: string;
    academic_year?: string;
    division?: string;
  }): Promise<User> => {
    const response = await api.post('/users', data);
    return response.data;
  },

  update: async (id: number, data: Partial<User>): Promise<User> => {
    const response = await api.put(`/users/${id}`, data);
    return response.data;
  },

  getTeachers: async (): Promise<User[]> => {
    const response = await api.get('/teachers');
    return response.data;
  },
};

// Division assignments API
export const divisionsApi = {
  list: async (params?: { academic_year?: string; division?: string }): Promise<DivisionAssignment[]> => {
    const response = await api.get('/divisions', { params });
    return response.data;
  },

  create: async (data: { teacher_id: number; academic_year: string; division: string }): Promise<DivisionAssignment> => {
    const response = await api.post('/divisions', data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/divisions/${id}`);
  },
};

// Category routing API
export const routingApi = {
  list: async (): Promise<CategoryRouting[]> => {
    const response = await api.get('/routing');
    return response.data;
  },

  update: async (category: string, data: {
    default_assignee_role?: string;
    requires_hod_approval?: boolean;
    escalation_days?: number;
    config?: Record<string, unknown>;
  }): Promise<CategoryRouting> => {
    const response = await api.put(`/routing/${category}`, data);
    return response.data;
  },
};

// Stats API
export const statsApi = {
  getDashboardStats: async (): Promise<DashboardStats> => {
    const response = await api.get('/stats/dashboard');
    return response.data;
  },

  getTeacherWorkload: async (): Promise<TeacherWorkload[]> => {
    const response = await api.get('/stats/teacher-workload');
    return response.data;
  },

  getAnalytics: async (months = 6): Promise<AnalyticsData> => {
    const response = await api.get('/stats/analytics', { params: { months } });
    return response.data;
  },
};

export default api;
