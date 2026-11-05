import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from '../Dashboard';
import * as donorApi from '../../../features/donor/services/donorApi';

import useAuthStore from '../../../store/authStore';
vi.mock('../../../store/authStore');
// Mock the API calls
vi.mock('../../../features/donor/services/donorApi', () => ({
  getMyStats: vi.fn(),
  updateEmergencyAvailability: vi.fn()
}));

// Mock Toast to prevent errors
vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

describe('Donor Dashboard Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.mockReturnValue({ user: { firstName: 'Test', bloodGroup: 'O_POSITIVE' } });
  });

  it('renders dashboard with stats successfully', async () => {
    donorApi.getMyStats.mockResolvedValueOnce({
      data: {
        data: {
          stats: {
            totalDonations: 5,
            emergencyAvailability: false,
            nextEligibleDate: '2026-10-15T00:00:00Z'
          }
        }
      }
    });

    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    
    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument(); // total donations
      
    });
    
    expect(donorApi.getMyStats).toHaveBeenCalledTimes(1);
  });

  it('toggles emergency availability', async () => {
    donorApi.getMyStats.mockResolvedValueOnce({
      data: {
        data: {
          stats: {
            totalDonations: 2,
            emergencyAvailability: false,
            nextEligibleDate: '2026-10-15T00:00:00Z'
          }
        }
      }
    });
    donorApi.updateEmergencyAvailability.mockResolvedValueOnce({});

    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    
    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    // Find and click the toggle
    const toggleButton = screen.getByRole('button', { name: /toggle emergency availability/i });
    fireEvent.click(toggleButton);

    await waitFor(() => {
      expect(donorApi.updateEmergencyAvailability).toHaveBeenCalledWith(true);
    });
  });
});
