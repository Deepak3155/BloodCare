import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import HospitalDashboard from '../HospitalDashboard';
import * as hospitalApi from '../../../features/hospital/services/hospitalApi';
import * as bloodRequestApi from '../../../features/bloodRequests/services/bloodRequestApi';
import * as inventoryApi from '../../../features/inventory/services/inventoryApi';

// Mock APIs
vi.mock('../../../features/hospital/services/hospitalApi', () => ({
  getMyHospital: vi.fn(),
}));

vi.mock('../../../features/bloodRequests/services/bloodRequestApi', () => ({
  getMyBloodRequests: vi.fn(),
}));

vi.mock('../../../features/inventory/services/inventoryApi', () => ({
  getInventoryAvailability: vi.fn(),
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock('../../../store/authStore', () => ({
  default: () => ({
    user: {
      sub: 'hosp_user_1',
      firstName: 'Apex',
      lastName: 'Care',
      role: 'HOSPITAL',
    },
  }),
}));

const mockHospitalData = {
  data: {
    data: {
      _id: 'hosp_1',
      legalName: 'Apex Multispeciality Hospital',
      displayName: 'Apex General Hospital',
      hospitalCode: 'HSP-APEX-01',
      city: 'Bengaluru',
      state: 'Karnataka',
      verificationStatus: 'VERIFIED',
      emergencyDepartment: true,
    },
  },
};

const mockRequestsData = {
  data: {
    data: {
      items: [
        {
          _id: 'req_1',
          requestCode: 'REQ-2026-001',
          bloodGroup: 'O_POSITIVE',
          componentType: 'PRBC',
          unitsRequested: 4,
          reservedUnits: 2,
          fulfilledUnits: 0,
          urgency: 'EMERGENCY',
          requiredBy: '2026-11-06T10:00:00Z',
          status: 'PENDING',
          patientId: { firstName: 'Robert', lastName: 'Langdon', patientCode: 'PT-9988' },
        },
        {
          _id: 'req_2',
          requestCode: 'REQ-2026-002',
          bloodGroup: 'A_POSITIVE',
          componentType: 'WHOLE_BLOOD',
          unitsRequested: 2,
          reservedUnits: 2,
          fulfilledUnits: 2,
          urgency: 'ROUTINE',
          requiredBy: '2026-11-07T14:00:00Z',
          status: 'FULFILLED',
          patientId: { firstName: 'Alice', lastName: 'Morgan', patientCode: 'PT-1122' },
        },
      ],
      total: 2,
    },
  },
};

const mockInventoryData = {
  data: {
    data: {
      units: [
        { _id: { bloodGroup: 'O_POSITIVE' }, count: 12 },
        { _id: { bloodGroup: 'A_POSITIVE' }, count: 8 },
      ],
      components: [
        { _id: { bloodGroup: 'O_POSITIVE', componentType: 'PRBC' }, count: 15 },
      ],
    },
  },
};

describe('Hospital Dashboard Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    hospitalApi.getMyHospital.mockReturnValue(new Promise(() => {}));
    bloodRequestApi.getMyBloodRequests.mockReturnValue(new Promise(() => {}));
    inventoryApi.getInventoryAvailability.mockReturnValue(new Promise(() => {}));

    render(
      <BrowserRouter>
        <HospitalDashboard />
      </BrowserRouter>
    );

    expect(screen.getByText('Loading hospital operations dashboard...')).toBeInTheDocument();
  });

  it('renders hospital identity, metrics, emergency alert, and inventory accurately', async () => {
    hospitalApi.getMyHospital.mockResolvedValue(mockHospitalData);
    bloodRequestApi.getMyBloodRequests.mockResolvedValue(mockRequestsData);
    inventoryApi.getInventoryAvailability.mockResolvedValue(mockInventoryData);

    render(
      <BrowserRouter>
        <HospitalDashboard />
      </BrowserRouter>
    );

    // Verify Hospital Identity
    await waitFor(() => {
      expect(screen.getByText('Apex General Hospital')).toBeInTheDocument();
    });
    expect(screen.getByText('Verified Clinical Partner')).toBeInTheDocument();
    expect(screen.getByText('#HSP-APEX-01')).toBeInTheDocument();
    expect(screen.getByText('Emergency Unit Active')).toBeInTheDocument();

    // Verify Operational Metrics
    expect(screen.getByText('Total Requisitions')).toBeInTheDocument();
    expect(screen.getByText('Pending Review')).toBeInTheDocument();
    expect(screen.getByText('Approved / Reserved')).toBeInTheDocument();
    expect(screen.getAllByText('Fulfilled').length).toBeGreaterThanOrEqual(1);

    // Verify Active Emergency Banner
    expect(screen.getByText(/Active STAT Emergency Requisitions/)).toBeInTheDocument();

    // Verify Request row appears in table
    await waitFor(() => {
      expect(screen.getAllByText('REQ-2026-001').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('Robert Langdon')).toBeInTheDocument();

    // Verify Central Bank Live Availability and Activity Section
    expect(screen.getByText('Central Bank Availability')).toBeInTheDocument();
    expect(screen.getByText('Recent Requisition Activity')).toBeInTheDocument();
    expect(screen.getByText('Whole Blood Units')).toBeInTheDocument();
  });

  it('filters requests correctly when clicking filter tabs', async () => {
    hospitalApi.getMyHospital.mockResolvedValue(mockHospitalData);
    bloodRequestApi.getMyBloodRequests.mockResolvedValue(mockRequestsData);
    inventoryApi.getInventoryAvailability.mockResolvedValue(mockInventoryData);

    render(
      <BrowserRouter>
        <HospitalDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('REQ-2026-001').length).toBeGreaterThanOrEqual(1);
    });

    // Click Fulfilled filter tab
    const fulfilledTab = screen.getByRole('button', { name: 'Fulfilled' });
    fireEvent.click(fulfilledTab);

    // Verify fulfilled request is present
    expect(screen.getAllByText('REQ-2026-002').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Alice Morgan')).toBeInTheDocument();
    expect(screen.queryByText('Robert Langdon')).not.toBeInTheDocument();
  });
});
