import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import BloodBankList from '../bloodbanks/BloodBankList';
import BranchList from '../branches/BranchList';
import HospitalList from '../hospitals/HospitalList';
import StaffList from '../staff/StaffList';
import AdminBloodRequestList from '../requests/AdminBloodRequestList';

import * as bloodBankApi from '../../../features/bloodBanks/services/bloodBankApi';
import * as branchApi from '../../../features/branches/services/branchApi';
import * as hospitalApi from '../../../features/hospital/services/hospitalApi';
import * as staffApi from '../../../features/staff/services/staffApi';
import * as bloodRequestApi from '../../../features/bloodRequests/services/bloodRequestApi';

vi.mock('../../../features/bloodBanks/services/bloodBankApi');
vi.mock('../../../features/branches/services/branchApi');
vi.mock('../../../features/hospital/services/hospitalApi');
vi.mock('../../../features/staff/services/staffApi');
vi.mock('../../../features/bloodRequests/services/bloodRequestApi');
vi.mock('../../../components/ui/Toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() }
}));

const renderWithRouter = (ui) => render(<BrowserRouter>{ui}</BrowserRouter>);

describe('Phase 6.6B — Super Admin Management Modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Module 1: Blood Bank Management', () => {
    it('renders blood banks directory with real pagination and data', async () => {
      bloodBankApi.getBloodBanks.mockResolvedValueOnce({
        data: {
          data: {
            bloodBanks: [
              {
                _id: 'bb1',
                name: 'Bengaluru Cryo-Vault Central',
                registrationNumber: 'BB-REG-001',
                city: 'Bengaluru',
                state: 'Karnataka',
                contactPhone: '+91 80 1234 5678',
                contactEmail: 'central@cryovault.org',
                branchCount: 3,
                status: 'ACTIVE',
                createdAt: new Date().toISOString()
              }
            ],
            pagination: { page: 1, limit: 10, total: 1, pages: 1 }
          }
        }
      });

      renderWithRouter(<BloodBankList />);

      await waitFor(() => {
        expect(screen.getByText('Bengaluru Cryo-Vault Central')).toBeInTheDocument();
        expect(screen.getByText('BB-REG-001')).toBeInTheDocument();
        expect(screen.getByText('Bengaluru, Karnataka')).toBeInTheDocument();
        expect(screen.getByText('ACTIVE')).toBeInTheDocument();
      });
    });

    it('opens registration modal when clicking Register Blood Bank', async () => {
      bloodBankApi.getBloodBanks.mockResolvedValueOnce({
        data: { data: { bloodBanks: [], pagination: { total: 0, pages: 1 } } }
      });

      renderWithRouter(<BloodBankList />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Blood Bank Management/i })).toBeInTheDocument();
      });

      const registerBtn = screen.getByRole('button', { name: /Register Blood Bank/i });
      fireEvent.click(registerBtn);

      expect(screen.getByRole('heading', { name: /Register New Blood Bank/i })).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/e\.g\. Bangalore Cryo-Vault Central/i)).toBeInTheDocument();
    });
  });

  describe('Module 2: Branch Management', () => {
    it('renders branches directory with parent blood bank details', async () => {
      bloodBankApi.getBloodBanks.mockResolvedValueOnce({
        data: { data: { bloodBanks: [{ _id: 'bb1', name: 'Central Vault' }] } }
      });
      branchApi.getBranches.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'br1',
                name: 'Indiranagar Satellite Node',
                branchCode: 'BR-001',
                bloodBankId: { _id: 'bb1', name: 'Central Vault' },
                city: 'Bengaluru',
                state: 'Karnataka',
                phone: '+91 80 9876 5432',
                email: 'indiranagar@bloodcare.org',
                status: 'ACTIVE',
                operatingHours: '08:00 - 20:00'
              }
            ],
            pagination: { page: 1, limit: 10, total: 1, pages: 1 }
          }
        }
      });

      renderWithRouter(<BranchList />);

      await waitFor(() => {
        expect(screen.getByText('Indiranagar Satellite Node')).toBeInTheDocument();
        expect(screen.getByText(/Code: BR-001/i)).toBeInTheDocument();
        expect(screen.getAllByText('Central Vault').length).toBeGreaterThanOrEqual(1);
      });
    });
  });

  describe('Module 3: Hospital Management', () => {
    it('renders hospitals with verification statuses and allows review trigger', async () => {
      hospitalApi.getHospitals.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'hosp1',
                legalName: 'Manipal Apex Hospital',
                hospitalCode: 'HOSP-BLR-01',
                registrationNumber: 'KA-MED-9901',
                city: 'Bengaluru',
                state: 'Karnataka',
                phone: '+91 80 2233 4455',
                verificationStatus: 'PENDING',
                createdAt: new Date().toISOString()
              }
            ],
            pagination: { page: 1, limit: 10, total: 1, pages: 1 }
          }
        }
      });

      renderWithRouter(<HospitalList />);

      await waitFor(() => {
        expect(screen.getByText('Manipal Apex Hospital')).toBeInTheDocument();
        expect(screen.getByText('PENDING REVIEW')).toBeInTheDocument();
      });

      const approveBtn = screen.getByTitle(/Approve Hospital Registration/i);
      fireEvent.click(approveBtn);

      expect(screen.getByRole('heading', { name: /Approve Hospital Verification/i })).toBeInTheDocument();
    });
  });

  describe('Module 4: Staff Management', () => {
    it('renders staff directory with assigned blood banks and roles', async () => {
      bloodBankApi.getBloodBanks.mockResolvedValueOnce({ data: { data: { bloodBanks: [] } } });
      branchApi.getBranches.mockResolvedValueOnce({ data: { data: { items: [] } } });
      staffApi.getStaffList.mockResolvedValueOnce({
        data: {
          data: {
            staff: [
              {
                _id: 'st1',
                employeeId: 'EMP-00101',
                userId: { firstName: 'Anita', lastName: 'Rao', email: 'anita.rao@bloodcare.org', role: 'STAFF' },
                bloodBankId: { name: 'Bengaluru Central Cryo-Vault' },
                designation: 'Senior Lab Technologist',
                department: 'Transfusion Medicine',
                employmentStatus: 'ACTIVE'
              }
            ],
            pagination: { page: 1, limit: 10, total: 1, pages: 1 }
          }
        }
      });

      renderWithRouter(<StaffList />);

      await waitFor(() => {
        expect(screen.getByText('Anita Rao')).toBeInTheDocument();
        expect(screen.getByText('EMP-00101')).toBeInTheDocument();
        expect(screen.getByText('Senior Lab Technologist')).toBeInTheDocument();
      });
    });
  });

  describe('Module 6: Blood Request Management', () => {
    it('renders blood requests stream with allocation progress and distinct statuses', async () => {
      bloodRequestApi.getBloodRequests.mockResolvedValueOnce({
        data: {
          data: {
            items: [
              {
                _id: 'req1',
                requestCode: 'REQ-2026-9001',
                hospitalId: { legalName: 'Apollo Speciality Center', city: 'Bengaluru' },
                bloodGroup: 'O_NEGATIVE',
                componentType: 'RED_BLOOD_CELLS',
                unitsRequested: 4,
                reservedUnits: 2,
                fulfilledUnits: 0,
                urgency: 'URGENT',
                status: 'PARTIALLY_RESERVED',
                createdAt: new Date().toISOString()
              }
            ],
            total: 1,
            page: 1,
            totalPages: 1
          }
        }
      });

      renderWithRouter(<AdminBloodRequestList />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-9001')).toBeInTheDocument();
        expect(screen.getByText('Apollo Speciality Center')).toBeInTheDocument();
        expect(screen.getAllByText('O-').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('RED BLOOD CELLS')).toBeInTheDocument();
        expect(screen.getByText('URGENT')).toBeInTheDocument();
        expect(screen.getByText('PARTIALLY_RESERVED')).toBeInTheDocument();
      });
    });
  });
});
