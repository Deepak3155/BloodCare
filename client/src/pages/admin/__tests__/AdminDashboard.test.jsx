import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from '../AdminDashboard';
import * as reportingApi from '../../../features/reporting/services/reportingApi';
import * as bloodBankApi from '../../../features/bloodBanks/services/bloodBankApi';
import useAuthStore from '../../../store/authStore';

vi.mock('../../../features/reporting/services/reportingApi', () => ({
  getDashboardSummary: vi.fn(),
  getInventoryReport: vi.fn()
}));

vi.mock('../../../features/bloodBanks/services/bloodBankApi', () => ({
  getBloodBanks: vi.fn()
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() }
}));

describe('Admin Dashboard Enterprise Redesign', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: {
        firstName: 'Alexander',
        lastName: 'Sen',
        role: 'SUPER_ADMIN',
        email: 'admin@bloodcare.gov'
      }
    });
  });

  it('renders executive summary with genuine KPI cards and requisition pipeline', async () => {
    reportingApi.getDashboardSummary.mockResolvedValueOnce({
      data: {
        data: {
          registeredBloodBanks: 38,
          registeredHospitals: 142,
          registeredDonors: 14820,
          activeBloodRequests: 49,
          requestBreakdown: {
            pending: 12,
            approvedReserved: 18,
            fulfilled: 15,
            emergency: 4
          },
          hospitalsOverview: [
            {
              _id: 'hosp1',
              displayName: 'City Care Trauma Center',
              hospitalCode: 'HSP-KA-8819',
              city: 'Bengaluru',
              state: 'Karnataka',
              verificationStatus: 'VERIFIED'
            }
          ],
          recentActivity: [
            {
              _id: 'log1',
              timestamp: '2026-11-18T08:30:00.000Z',
              action: 'HOSPITAL_ACCREDITATION_VERIFIED',
              entityType: 'Hospital',
              entityId: 'hosp1',
              actorUserId: {
                firstName: 'Dr. A.',
                lastName: 'Sen',
                role: 'SUPER_ADMIN'
              }
            }
          ]
        }
      }
    });

    bloodBankApi.getBloodBanks.mockResolvedValueOnce({
      data: {
        data: {
          bloodBanks: [
            {
              _id: 'bb1',
              name: 'Bengaluru Central Cryo-Vault',
              registrationNumber: 'BB-BLR-01',
              city: 'Bengaluru',
              state: 'Karnataka',
              branchCount: 4,
              status: 'ACTIVE',
              createdAt: '2026-01-15T10:00:00.000Z'
            }
          ],
          pagination: {
            page: 1,
            limit: 5,
            total: 1,
            totalPages: 1
          }
        }
      }
    });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Welcome header
      expect(screen.getByText(/Welcome back, Alexander Sen/i)).toBeInTheDocument();
      expect(screen.getByText(/SUPER ADMIN CONSOLE/i)).toBeInTheDocument();

      // 4 Main KPI Cards
      expect(screen.getByText('Registered Blood Banks')).toBeInTheDocument();
      expect(screen.getByText('38')).toBeInTheDocument();

      expect(screen.getByText('Registered Hospitals')).toBeInTheDocument();
      expect(screen.getByText('142')).toBeInTheDocument();

      expect(screen.getByText('Registered Donors')).toBeInTheDocument();
      expect(screen.getByText('14820')).toBeInTheDocument();

      expect(screen.getByText('Active Blood Requests')).toBeInTheDocument();
      expect(screen.getByText('49')).toBeInTheDocument();

      // Requisition Pipeline Breakdown
      expect(screen.getByText('Blood Requisition Pipeline')).toBeInTheDocument();
      expect(screen.getByText('Pending Review')).toBeInTheDocument();
      expect(screen.getByText('Approved & Reserved')).toBeInTheDocument();
      expect(screen.getByText('Fulfilled Complete')).toBeInTheDocument();
      expect(screen.getByText(/Emergency STAT/i)).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('18')).toBeInTheDocument();
      expect(screen.getByText('15')).toBeInTheDocument();
      expect(screen.getAllByText('4').length).toBeGreaterThanOrEqual(1);

      // Blood Bank Network table
      expect(screen.getByText('Bengaluru Central Cryo-Vault')).toBeInTheDocument();
      expect(screen.getByText('BB-BLR-01')).toBeInTheDocument();

      // Hospital Network overview
      expect(screen.getByText('City Care Trauma Center')).toBeInTheDocument();
      expect(screen.getByText('HSP-KA-8819')).toBeInTheDocument();

      // Audit Ledger
      expect(screen.getByText('Security Audit Ledger & System Activity')).toBeInTheDocument();
      expect(screen.getByText('Dr. A. Sen')).toBeInTheDocument();
      expect(screen.getByText('HOSPITAL ACCREDITATION VERIFIED')).toBeInTheDocument();

      // Quick Actions
      expect(screen.getByText('Hospital Management')).toBeInTheDocument();
      expect(screen.getByText('Staff Management')).toBeInTheDocument();
      expect(screen.getByText('Central Inventory')).toBeInTheDocument();
      expect(screen.getByText('Registered Facilities')).toBeInTheDocument();
      expect(screen.getByText('Platform Reports & Analytics')).toBeInTheDocument();
    }, { timeout: 5000 });
  });

  it('handles empty state and error state gracefully', async () => {
    reportingApi.getDashboardSummary.mockRejectedValueOnce(new Error('Network Error'));
    bloodBankApi.getBloodBanks.mockResolvedValueOnce({
      data: {
        data: {
          bloodBanks: [],
          pagination: { page: 1, limit: 5, total: 0, totalPages: 1 }
        }
      }
    });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Failed to load summary records/i)).toBeInTheDocument();
      expect(screen.getByText(/No blood banks found/i)).toBeInTheDocument();
    });
  });
});
