import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

import Collection from '../donations/Collection';
import LaboratoryDashboard from '../laboratory/LaboratoryDashboard';
import ComponentSeparation from '../laboratory/ComponentSeparation';
import InventoryDashboard from '../inventory/InventoryDashboard';
import StaffRequestList from '../requests/StaffRequestList';

import * as donationApi from '../../../features/donation/services/donationApi';
import * as laboratoryApi from '../../../features/laboratory/services/laboratoryApi';
import * as inventoryApi from '../../../features/inventory/services/inventoryApi';
import * as bloodRequestApi from '../../../features/bloodRequests/services/bloodRequestApi';

vi.mock('../../../features/donation/services/donationApi', () => ({
  getDonations: vi.fn(),
  completeCollection: vi.fn(),
}));

vi.mock('../../../features/laboratory/services/laboratoryApi', () => ({
  getLabQueue: vi.fn(),
  separateComponents: vi.fn(),
}));

vi.mock('../../../features/inventory/services/inventoryApi', () => ({
  getInventoryAvailability: vi.fn(),
  getInventoryList: vi.fn(),
  reserveComponent: vi.fn(),
  issueComponent: vi.fn(),
}));

vi.mock('../../../features/bloodRequests/services/bloodRequestApi', () => ({
  getBloodRequests: vi.fn(),
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('Staff Operational Pages (Phase 6.5B)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Phlebotomy & Collection', () => {
    it('renders collection queue and initiates draw modal', async () => {
      donationApi.getDonations.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'don1',
                donationCode: 'DON-2026-0001',
                donorId: {
                  _id: 'dn1',
                  donorCode: 'DNR-001',
                  bloodGroup: 'O_POSITIVE',
                  userId: { firstName: 'Alice', lastName: 'Smith' },
                },
                donationType: 'WHOLE_BLOOD',
                collectionStatus: 'SCHEDULED',
              },
            ],
          },
        },
      });

      render(
        <MemoryRouter>
          <Collection />
        </MemoryRouter>
      );

      expect(screen.getByText('Loading collection queue...')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByText('DON-2026-0001')).toBeInTheDocument();
        expect(screen.getByText('Alice Smith')).toBeInTheDocument();
      });

      const recordBtn = screen.getByRole('button', { name: /Record Collection/i });
      fireEvent.click(recordBtn);

      expect(screen.getByText('Record Blood Collection Draw')).toBeInTheDocument();
    });
  });

  describe('Laboratory Queue', () => {
    it('renders laboratory queue with quarantined units', async () => {
      laboratoryApi.getLabQueue.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'unit1',
                unitCode: 'BCU-2026-0001',
                volume: 450,
                status: 'QUARANTINED',
                collectionDate: '2026-11-05T00:00:00Z',
              },
            ],
          },
        },
      });

      render(
        <MemoryRouter>
          <LaboratoryDashboard />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('BCU-2026-0001')).toBeInTheDocument();
        expect(screen.getByText('Process Unit')).toBeInTheDocument();
      });
    });
  });

  describe('Component Separation', () => {
    it('submits fractionation and displays generated child components', async () => {
      laboratoryApi.separateComponents.mockResolvedValueOnce({
        data: {
          data: {
            components: [
              { componentCode: 'CMP-RBC-001', componentType: 'RED_BLOOD_CELLS', volume: 250 },
              { componentCode: 'CMP-FFP-001', componentType: 'PLASMA', volume: 200 },
            ],
          },
        },
      });

      render(
        <MemoryRouter>
          <ComponentSeparation />
        </MemoryRouter>
      );

      const input = screen.getByPlaceholderText(/Enter verified Whole Blood DIN/i);
      fireEvent.change(input, { target: { value: 'BCU-2026-0001' } });

      const submitBtn = screen.getByRole('button', { name: /Process Component Separation/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(laboratoryApi.separateComponents).toHaveBeenCalledWith('BCU-2026-0001', expect.any(Object));
        expect(screen.getByText('Components Generated Successfully')).toBeInTheDocument();
        expect(screen.getByText('CMP-RBC-001')).toBeInTheDocument();
        expect(screen.getByText('CMP-FFP-001')).toBeInTheDocument();
      });
    });
  });

  describe('Central Blood Inventory', () => {
    it('renders inventory breakdown metrics and blood group matrix', async () => {
      inventoryApi.getInventoryAvailability.mockResolvedValueOnce({
        data: {
          data: {
            units: [
              { _id: { bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE' }, count: 14 },
            ],
            components: [
              { _id: { bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE', componentType: 'RED_BLOOD_CELLS' }, count: 8 },
            ],
            statusBreakdown: {
              AVAILABLE: 22,
              RESERVED: 4,
              QUARANTINED: 6,
              EXPIRED: 1,
            },
          },
        },
      });

      inventoryApi.getInventoryList.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'cmp1',
                componentCode: 'CMP-101',
                bloodGroup: 'O_POSITIVE',
                componentType: 'RED_BLOOD_CELLS',
                volume: 250,
                status: 'AVAILABLE',
                expiryDate: '2026-12-01T00:00:00Z',
              },
            ],
            total: 1,
          },
        },
      });

      render(
        <MemoryRouter>
          <InventoryDashboard />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('22')).toBeInTheDocument();
        expect(screen.getByText('Whole Blood Units')).toBeInTheDocument();
        expect(screen.getByText('Fractionated Components')).toBeInTheDocument();
      });
    });
  });

  describe('Hospital Requests & Blood Issues Queue', () => {
    it('renders hospital blood requests and handles reserve modal', async () => {
      bloodRequestApi.getBloodRequests.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'req1',
                requestCode: 'REQ-2026-001',
                hospitalId: { name: 'Metro General Hospital' },
                patientId: { name: 'Robert Paulson', patientIdNumber: 'PT-9988' },
                bloodGroup: 'O_POSITIVE',
                componentType: 'RED_BLOOD_CELLS',
                unitsRequested: 2,
                reservedUnits: 0,
                fulfilledUnits: 0,
                urgency: 'URGENT',
                status: 'SUBMITTED',
              },
            ],
          },
        },
      });

      inventoryApi.getInventoryList.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'cmp-avail-1',
                componentCode: 'CMP-O-POS-001',
                bloodGroup: 'O_POSITIVE',
                rhFactor: 'POSITIVE',
                volume: 250,
                expiryDate: '2026-12-15T00:00:00Z',
              },
            ],
          },
        },
      });

      render(
        <MemoryRouter>
          <StaffRequestList />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
        expect(screen.getByText('Metro General Hospital')).toBeInTheDocument();
        expect(screen.getByText('Robert Paulson')).toBeInTheDocument();
      });

      const reserveBtn = screen.getByRole('button', { name: /Reserve Unit/i });
      fireEvent.click(reserveBtn);

      await waitFor(() => {
        expect(screen.getByText('Reserve Blood Unit for Request')).toBeInTheDocument();
      });
    });
  });
});
