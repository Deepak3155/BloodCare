import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import EmergencyRequests from '../emergency/EmergencyRequests';
import * as emergencyApi from '../../../features/emergencyRequests/services/emergencyRequestApi';
import * as patientApi from '../../../features/patient/services/patientApi';

vi.mock('../../../features/emergencyRequests/services/emergencyRequestApi', () => ({
  getEmergencyRequests: vi.fn(),
  createEmergencyRequest: vi.fn(),
  escalateEmergencyRequest: vi.fn(),
  updateEmergencyRequestStatus: vi.fn(),
  getEmergencyRequest: vi.fn(),
}));

vi.mock('../../../features/patient/services/patientApi', () => ({
  getPatients: vi.fn(),
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

const mockEmergencies = {
  data: {
    data: {
      items: [
        {
          _id: 'emg_1',
          emergencyCode: 'EMR-2026-001',
          bloodGroup: 'O_POSITIVE',
          rhFactor: 'POSITIVE',
          componentType: 'PRBC',
          unitsRequired: 3,
          severity: 'CRITICAL',
          requiredImmediately: true,
          status: 'OPEN',
          alertStatus: 'IN_PROGRESS',
          emergencyType: 'Trauma / Massive Hemorrhage',
          hospitalLocation: 'Trauma Bay 1',
          doctorName: 'Dr. Arjun Singh',
          patientId: {
            _id: 'pat_1',
            firstName: 'Amit',
            lastName: 'Patel',
            patientCode: 'PAT-2026-001'
          },
          bloodRequestId: {
            _id: 'req_1',
            requestCode: 'REQ-2026-001'
          },
          createdAt: '2026-11-05T01:00:00Z'
        }
      ],
      total: 1
    }
  }
};

const mockPatients = {
  data: {
    data: {
      items: [
        {
          _id: 'pat_1',
          patientCode: 'PAT-2026-001',
          firstName: 'Amit',
          lastName: 'Patel',
          bloodGroup: 'O_POSITIVE',
          rhFactor: 'POSITIVE',
          ward: 'ICU'
        }
      ],
      total: 1
    }
  }
};

describe('EmergencyRequests Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    emergencyApi.getEmergencyRequests.mockResolvedValue(mockEmergencies);
    patientApi.getPatients.mockResolvedValue(mockPatients);
  });

  it('renders emergency requests header, KPIs, and table data', async () => {
    render(
      <BrowserRouter>
        <EmergencyRequests />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Emergency Requests')).toBeInTheDocument();
      expect(screen.getByText('EMR-2026-001')).toBeInTheDocument();
      expect(screen.getByText('Amit Patel')).toBeInTheDocument();
      expect(screen.getAllByText('3 u').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('CRITICAL').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('opens create modal when clicking Create STAT Request', async () => {
    render(
      <BrowserRouter>
        <EmergencyRequests />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Emergency Requests')).toBeInTheDocument();
    });

    const createBtn = screen.getByRole('button', { name: /create stat request/i });
    fireEvent.click(createBtn);

    expect(screen.getByText('Create STAT Emergency Request')).toBeInTheDocument();
    expect(screen.getByText(/Dispatch Emergency Requisition/i)).toBeInTheDocument();
  });
});
