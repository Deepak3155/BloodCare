import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Reports from '../Reports';
import * as reportingApi from '../../../features/reporting/services/reportingApi';

vi.mock('../../../features/reporting/services/reportingApi', () => ({
  getInventoryReport: vi.fn(),
  getDonationReport: vi.fn(),
  getBloodRequestReport: vi.fn(),
  getEmergencyRequestReport: vi.fn(),
  getTransferReport: vi.fn(),
  getDonorReport: vi.fn(),
  getCampReport: vi.fn(),
  getHospitalReport: vi.fn(),
  getMonetaryDonationReport: vi.fn(),
  getAchievementReport: vi.fn(),
  getDashboardSummary: vi.fn()
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: { error: vi.fn() }
}));

describe('Admin Reports Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads default report on mount', async () => {
    reportingApi.getInventoryReport.mockResolvedValueOnce({
      data: {
        data: {
          summary: { totalUnits: 100 },
          items: [{ bloodGroup: 'O+', count: 50 }]
        }
      }
    });

    render(<Reports />);
    
    await waitFor(() => {
      expect(screen.getByText('total Units', { exact: false })).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument();
      expect(screen.getByText('blood Group', { exact: false })).toBeInTheDocument(); 
      expect(screen.getByText('O+')).toBeInTheDocument(); 
    });
  });

  it('handles empty datasets cleanly', async () => {
    reportingApi.getInventoryReport.mockResolvedValueOnce({
      data: {
        data: {
          summary: { totalUnits: 0 },
          items: []
        }
      }
    });

    render(<Reports />);
    
    await waitFor(() => {
      expect(screen.getByText('No data')).toBeInTheDocument();
    });
  });
});
