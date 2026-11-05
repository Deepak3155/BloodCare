import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import PatientList from '../patients/PatientList';
import * as patientApi from '../../../features/patient/services/patientApi';

vi.mock('../../../features/patient/services/patientApi', () => ({
  getPatients: vi.fn(),
  createPatient: vi.fn(),
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

const mockPatients = {
  data: {
    data: {
      items: [
        {
          _id: 'pat_1',
          patientCode: 'PAT-2026-001',
          medicalRecordNumber: 'MRN-7788',
          firstName: 'Michael',
          lastName: 'Scott',
          gender: 'MALE',
          dateOfBirth: '1975-03-15T00:00:00Z',
          bloodGroup: 'O_POSITIVE',
          rhFactor: 'POSITIVE',
          bloodGroupVerified: true,
          ward: 'Intensive Care Unit (ICU)',
          room: 'Bed 04',
          doctorName: 'Dr. Gregory House',
          doctorContact: '+1-555-0199',
          diagnosis: 'Severe Acute Anemia',
          status: 'ACTIVE'
        }
      ],
      total: 1
    }
  }
};

describe('PatientList Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    patientApi.getPatients.mockResolvedValue(mockPatients);
  });

  it('renders patient management header, KPIs, and patient rows', async () => {
    render(
      <BrowserRouter>
        <PatientList />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Patients Management')).toBeInTheDocument();
      expect(screen.getByText('PAT-2026-001')).toBeInTheDocument();
      expect(screen.getByText('Michael Scott')).toBeInTheDocument();
      expect(screen.getByText('O+')).toBeInTheDocument();
      expect(screen.getByText('Verified')).toBeInTheDocument();
      expect(screen.getByText('Intensive Care Unit (ICU)')).toBeInTheDocument();
    });
  });

  it('opens register patient modal when clicking Register Patient', async () => {
    render(
      <BrowserRouter>
        <PatientList />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Patients Management')).toBeInTheDocument();
    });

    const addBtn = screen.getByRole('button', { name: /register patient/i });
    fireEvent.click(addBtn);

    expect(screen.getByText('Register Inpatient')).toBeInTheDocument();
    expect(screen.getByText(/Admit Patient/i)).toBeInTheDocument();
  });
});
