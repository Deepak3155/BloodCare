import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminDashboard from '../AdminDashboard';
import * as reportingApi from '../../../features/reporting/services/reportingApi';
import api from '../../../services/api';
import useAuthStore from '../../../store/authStore';

vi.mock('../../../features/reporting/services/reportingApi', () => ({
  getDashboardSummary: vi.fn(),
  getInventoryReport: vi.fn()
}));

vi.mock('../../../services/api', () => ({
  default: {
    get: vi.fn()
  }
}));

// Mock Recharts to avoid layout issues in JSDOM
vi.mock('recharts', async () => {
  const OriginalRechartsModule = await vi.importActual('recharts');
  return {
    ...OriginalRechartsModule,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: '100%', height: '300px' }}>
        {children}
      </div>
    ),
  };
});

vi.mock('../../../components/ui/Toast', () => ({
  toast: { error: vi.fn() }
}));

describe('Admin Dashboard Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Admin Dashboard metrics', async () => {
    useAuthStore.setState({ user: { role: 'SUPER_ADMIN' } });
    
    reportingApi.getDashboardSummary.mockResolvedValueOnce({
      data: {
        data: {
          totalDonors: 1000,
          donationsCompleted: 500,
          availableComponents: 1500,
          pendingRequests: 25,
          revenue: [{ total: 50000 }]
        }
      }
    });

    reportingApi.getInventoryReport.mockResolvedValueOnce({
      data: { data: [] }
    });

    api.get.mockResolvedValueOnce({
      data: { data: { docs: [] } }
    });

    render(<AdminDashboard />);
    
    await waitFor(() => {
      // Metric titles
      expect(screen.getByText('Total Donations')).toBeInTheDocument();
      expect(screen.getByText('Available Units')).toBeInTheDocument();
      expect(screen.getByText('Pending Requests')).toBeInTheDocument();
      expect(screen.getByText('Active Donors')).toBeInTheDocument();
      
      // Metric values
      expect(screen.getByText('1000')).toBeInTheDocument();
      expect(screen.getByText('500')).toBeInTheDocument();
      expect(screen.getByText('1500')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
    });
  });
});
