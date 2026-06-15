import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Navigate } from 'react-router-dom';

// Mock apiClient before importing AuthContext
vi.mock('../../lib/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import apiClient from '../../lib/apiClient';
import { AuthProvider, useAuth } from '../../context/AuthContext';
import { ProtectedRoute } from '../../components/ProtectedRoute';

const mockApiClient = apiClient as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
};

function TestUserDisplay() {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!user) return <div>No user</div>;
  return <div>User: {user.email}</div>;
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads user from /auth/session on mount', async () => {
    mockApiClient.get.mockResolvedValueOnce({
      data: {
        id: 'u1',
        email: 'admin@test.com',
        first_name: 'Admin',
        last_name: 'User',
        role: 'ADMIN',
        is_active: true,
        two_fa_enabled: false,
      },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <TestUserDisplay />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('User: admin@test.com')).toBeTruthy();
    });
  });

  it('sets user to null when session call fails', async () => {
    mockApiClient.get.mockRejectedValueOnce(new Error('401'));

    render(
      <MemoryRouter>
        <AuthProvider>
          <TestUserDisplay />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No user')).toBeTruthy();
    });
  });
});

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated user to /login', async () => {
    mockApiClient.get.mockRejectedValueOnce(new Error('401'));

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Protected content</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Login page')).toBeTruthy();
    });
  });

  it('renders children when user is authenticated', async () => {
    mockApiClient.get.mockResolvedValueOnce({
      data: {
        id: 'u2',
        email: 'rep@test.com',
        first_name: 'Rep',
        last_name: 'User',
        role: 'SALES_REP',
        is_active: true,
        two_fa_enabled: false,
      },
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Protected content</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Protected content')).toBeTruthy();
    });
  });

  it('shows 403 when user role is not allowed', async () => {
    mockApiClient.get.mockResolvedValueOnce({
      data: {
        id: 'u3',
        email: 'viewer@test.com',
        first_name: 'View',
        last_name: 'Er',
        role: 'VIEWER',
        is_active: true,
        two_fa_enabled: false,
      },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
                  <div>Admin content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('403')).toBeTruthy();
    });
  });
});
