import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LoginPage } from '../../features/auth/pages/LoginPage';

// Mock AuthContext
const mockLogin = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ login: mockLogin, user: null, loading: false, logout: vi.fn(), refresh: vi.fn() }),
}));

function renderLogin(initialPath = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Dashboard</div>} />
        <Route path="/2fa" element={<div>TwoFA</div>} />
        <Route path="/forgot-password" element={<div>ForgotPassword</div>} />
        <Route path="/register" element={<div>Register</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    mockLogin.mockReset();
  });

  it('renders email and password fields', () => {
    renderLogin();
    expect(screen.getByPlaceholderText('you@company.com')).toBeTruthy();
    expect(screen.getByPlaceholderText('••••••••')).toBeTruthy();
  });

  it('shows validation error for empty email', async () => {
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/valid email/i)).toBeTruthy();
    });
  });

  it('shows validation error for empty password', async () => {
    renderLogin();
    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'user@test.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/password is required/i)).toBeTruthy();
    });
  });

  it('calls login with email and password on submit', async () => {
    mockLogin.mockResolvedValueOnce({});
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'admin@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'SecurePass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalled();
      const [email, password] = mockLogin.mock.calls[0];
      expect(email).toBe('admin@test.com');
      expect(password).toBe('SecurePass1');
    });
  });

  it('redirects to /2fa when login returns requires2fa', async () => {
    mockLogin.mockResolvedValueOnce({ requires2fa: true });
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'user@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'SecurePass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('TwoFA')).toBeTruthy();
    });
  });

  it('shows server error message on failed login', async () => {
    mockLogin.mockRejectedValueOnce({ message: 'Invalid credentials' });
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'bad@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'wrongpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/invalid credentials/i)).toBeTruthy();
    });
  });
});
