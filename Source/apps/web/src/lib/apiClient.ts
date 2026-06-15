import axios, { type AxiosInstance, type AxiosResponse } from 'axios';

export interface ApiResponse<T = unknown> {
  data: T | null;
  error: string | null;
  meta: Record<string, unknown> | null;
}

export class ApiError extends Error {
  constructor(
    public readonly message: string,
    public readonly status: number,
    public readonly meta?: Record<string, unknown> | null
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const apiClient: AxiosInstance = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor: unwrap envelope
apiClient.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const envelope = response.data;
    if (envelope.error) {
      throw new ApiError(
        envelope.error,
        response.status,
        envelope.meta as Record<string, unknown> | null
      );
    }
    // Return the unwrapped data as the response
    response.data = envelope.data as unknown as ApiResponse;
    return response;
  },
  (error) => {
    if (error.response) {
      const status: number = error.response.status;
      if (status === 401 && window.location.pathname !== '/login') {
        window.location.href = '/login';
        return Promise.reject(error);
      }
      const envelope: ApiResponse = error.response.data;
      throw new ApiError(
        envelope?.error ?? 'An error occurred',
        status,
        envelope?.meta as Record<string, unknown> | null
      );
    }
    throw new ApiError('Network error', 0);
  }
);

export default apiClient;
