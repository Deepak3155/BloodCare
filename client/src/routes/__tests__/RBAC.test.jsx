import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminLayout from '../../layouts/AdminLayout';
import RoleRoute from '../RoleRoute';
import useAuthStore from '../../store/authStore';

// Mock NotificationDropdown to avoid api calls
vi.mock('../../components/notifications/NotificationDropdown', () => ({
  default: () => <div data-testid="notification-dropdown">Notifications</div>
}));

describe('RBAC Navigation & Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('AdminLayout Navigation Links', () => {
    it('STAFF sees only STAFF navigation', () => {
      useAuthStore.setState({ 
        user: { role: 'STAFF', firstName: 'John', lastName: 'Doe' },
        isAuthenticated: true,
        isInitialized: true
      });

      render(
        <MemoryRouter initialEntries={['/staff']}>
          <AdminLayout />
        </MemoryRouter>
      );

      // Should see Staff links
      expect(screen.getByText('Appointments')).toBeInTheDocument();
      expect(screen.getByText('Laboratory')).toBeInTheDocument();
      expect(screen.getByText('Component Separation')).toBeInTheDocument();
      expect(screen.getByText('Inventory')).toBeInTheDocument();
      
      // Should NOT see Admin links
      expect(screen.queryByText('Blood Banks')).not.toBeInTheDocument();
      expect(screen.queryByText('Branches')).not.toBeInTheDocument();
      expect(screen.queryByText('Reports')).not.toBeInTheDocument();
      expect(screen.queryByText('Settings')).not.toBeInTheDocument();
    });

    it('BLOOD_BANK_ADMIN navigation is distinct from STAFF navigation', () => {
      useAuthStore.setState({ 
        user: { role: 'BLOOD_BANK_ADMIN', firstName: 'Jane', lastName: 'Doe' },
        isAuthenticated: true,
        isInitialized: true
      });

      render(
        <MemoryRouter initialEntries={['/admin']}>
          <AdminLayout />
        </MemoryRouter>
      );

      // Should see BB Admin links
      expect(screen.getByText('Branches')).toBeInTheDocument();
      expect(screen.getByText('Staff')).toBeInTheDocument();
      expect(screen.getByText('Reports')).toBeInTheDocument();
      expect(screen.getByText('Settings')).toBeInTheDocument();
      
      // Should NOT see Staff-only links
      expect(screen.queryByText('Appointments')).not.toBeInTheDocument();
      expect(screen.queryByText('Laboratory')).not.toBeInTheDocument();
      
      // Should NOT see Super Admin global links
      expect(screen.queryByText('Blood Banks')).not.toBeInTheDocument();
      expect(screen.queryByText('Hospitals')).not.toBeInTheDocument();
    });

    it('SUPER_ADMIN navigation contains global administration options', () => {
      useAuthStore.setState({ 
        user: { role: 'SUPER_ADMIN', firstName: 'Boss', lastName: 'Admin' },
        isAuthenticated: true,
        isInitialized: true
      });

      render(
        <MemoryRouter initialEntries={['/admin']}>
          <AdminLayout />
        </MemoryRouter>
      );

      expect(screen.getByText('Blood Banks')).toBeInTheDocument();
      expect(screen.getByText('Hospitals')).toBeInTheDocument();
      expect(screen.getByText('Reports')).toBeInTheDocument();
      expect(screen.getByText('Settings')).toBeInTheDocument();
    });
  });

  describe('RoleRoute Component', () => {
    it('allows access to authorized role', () => {
      useAuthStore.setState({ 
        user: { role: 'STAFF' },
        isAuthenticated: true,
        isInitialized: true
      });

      render(
        <MemoryRouter initialEntries={['/protected']}>
          <Routes>
            <Route path="/protected" element={
              <RoleRoute allowedRoles={['STAFF']}>
                <div data-testid="protected-content">Authorized Content</div>
              </RoleRoute>
            } />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
    });

    it('redirects unauthorized access to /unauthorized', () => {
      useAuthStore.setState({ 
        user: { role: 'DONOR' },
        isAuthenticated: true,
        isInitialized: true
      });

      render(
        <MemoryRouter initialEntries={['/protected']}>
          <Routes>
            <Route path="/protected" element={
              <RoleRoute allowedRoles={['STAFF']}>
                <div data-testid="protected-content">Authorized Content</div>
              </RoleRoute>
            } />
            <Route path="/unauthorized" element={<div data-testid="unauthorized-page">Forbidden</div>} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      expect(screen.getByTestId('unauthorized-page')).toBeInTheDocument();
    });

    it('redirects unauthenticated access to /login', () => {
      useAuthStore.setState({ 
        user: null,
        isAuthenticated: false,
        isInitialized: true
      });

      render(
        <MemoryRouter initialEntries={['/protected']}>
          <Routes>
            <Route path="/protected" element={
              <RoleRoute allowedRoles={['STAFF']}>
                <div data-testid="protected-content">Authorized Content</div>
              </RoleRoute>
            } />
            <Route path="/login" element={<div data-testid="login-page">Login</div>} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      expect(screen.getByTestId('login-page')).toBeInTheDocument();
    });
  });
});
