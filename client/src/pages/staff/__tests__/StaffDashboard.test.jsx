import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import StaffDashboard from '../StaffDashboard';
import * as reportingApi from '../../../features/reporting/services/reportingApi';
import * as appointmentApi from '../../../features/appointments/services/appointmentApi';
import * as laboratoryApi from '../../../features/laboratory/services/laboratoryApi';
import * as inventoryApi from '../../../features/inventory/services/inventoryApi';
import * as staffApi from '../../../features/staff/services/staffApi';

// Mock APIs
vi.mock('../../../features/reporting/services/reportingApi', () => ({
  getDashboardSummary: vi.fn(),
  getInventoryReport: vi.fn()
}));

vi.mock('../../../features/appointments/services/appointmentApi', () => ({
  listAppointments: vi.fn(),
  updateAppointmentStatus: vi.fn()
}));

vi.mock('../../../features/laboratory/services/laboratoryApi', () => ({
  getLabQueue: vi.fn()
}));

vi.mock('../../../features/inventory/services/inventoryApi', () => ({
  getInventoryAvailability: vi.fn()
}));

vi.mock('../../../features/staff/services/staffApi', () => ({
  getMyStaffProfile: vi.fn()
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn()
  }
}));

vi.mock('../../../store/authStore', () => ({
  default: () => ({
    user: {
      _id: 'usr_staff_1',
      firstName: 'Rahul',
      lastName: 'Nair',
      role: 'STAFF'
    }
  })
}));

const renderDashboard = () => {
  return render(
    <BrowserRouter>
      <StaffDashboard />
    </BrowserRouter>
  );
};

describe('Staff Dashboard Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    reportingApi.getDashboardSummary.mockReturnValue(new Promise(() => {}));
    appointmentApi.listAppointments.mockReturnValue(new Promise(() => {}));
    laboratoryApi.getLabQueue.mockReturnValue(new Promise(() => {}));
    reportingApi.getInventoryReport.mockReturnValue(new Promise(() => {}));
    inventoryApi.getInventoryAvailability.mockReturnValue(new Promise(() => {}));
    staffApi.getMyStaffProfile.mockReturnValue(new Promise(() => {}));
    
    renderDashboard();
    expect(screen.getByText('Loading operational dashboard...')).toBeInTheDocument();
  });

  it('renders dashboard with stats from API successfully', async () => {
    reportingApi.getDashboardSummary.mockResolvedValueOnce({
      data: {
        data: {
          availableComponents: 24,
          pendingScreenings: 3
        }
      }
    });

    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            {
              _id: 'apt_1',
              appointmentCode: 'APT-1001',
              status: 'BOOKED',
              appointmentDate: new Date().toISOString(),
              donorId: {
                donorCode: 'BC-101',
                bloodGroup: 'O+',
                userId: { firstName: 'Rahul', lastName: 'Sharma' }
              }
            }
          ]
        }
      }
    });

    laboratoryApi.getLabQueue.mockResolvedValueOnce({
      data: {
        data: [
          {
            _id: 'lab_1',
            din: 'UNT-BLR-1234',
            bloodGroup: 'O+',
            status: 'QUARANTINE'
          }
        ]
      }
    });

    inventoryApi.getInventoryAvailability.mockResolvedValueOnce({
      data: {
        data: {
          statusBreakdown: {
            AVAILABLE: 24,
            RESERVED: 8,
            QUARANTINED: 3,
            EXPIRED: 1
          }
        }
      }
    });

    staffApi.getMyStaffProfile.mockResolvedValueOnce({
      data: {
        data: {
          employeeId: 'STF-BLR-0412',
          designation: 'Senior Blood Transfusion Officer (BTO)',
          bloodBankId: { name: 'Victoria Hospital Blood Bank' },
          branchId: { name: 'Bengaluru Central Hub' }
        }
      }
    });

    renderDashboard();
    
    await waitFor(() => {
      expect(screen.queryByText('Loading operational dashboard...')).not.toBeInTheDocument();
    });

    // Check staff greeting & identity
    expect(screen.getByText(/Welcome, Rahul Nair/i)).toBeInTheDocument();
    expect(screen.getByText(/Bengaluru Central Hub/i)).toBeInTheDocument();
    expect(screen.getByText(/#STF-BLR-0412/i)).toBeInTheDocument();

    // Check 4 compact KPI cards
    expect(screen.getByText("Today's Appointments")).toBeInTheDocument();
    expect(screen.getByText('Pending Screenings')).toBeInTheDocument();
    expect(screen.getByText('Pending Lab Tests')).toBeInTheDocument();
    expect(screen.getByText('Available Inventory')).toBeInTheDocument();

    // Check Appointment table rendered
    expect(screen.getByText("Today's Appointment Queue")).toBeInTheDocument();
    expect(screen.getByText('Rahul Sharma')).toBeInTheDocument();
    expect(screen.getByText('APT-1001')).toBeInTheDocument();

    // Check Pending Clinical Tasks
    expect(screen.getByText('Pending Clinical Tasks')).toBeInTheDocument();
    expect(screen.getByText(/Donor Screenings/i)).toBeInTheDocument();
    expect(screen.getByText(/Laboratory Tests/i)).toBeInTheDocument();

    // Check Inventory Snapshot
    expect(screen.getByText('Inventory Snapshot')).toBeInTheDocument();
    expect(screen.getAllByText('24').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('8')).toBeInTheDocument();
  });

  it('triggers check-in for a booked donor appointment', async () => {
    reportingApi.getDashboardSummary.mockResolvedValueOnce({ data: { data: {} } });
    laboratoryApi.getLabQueue.mockResolvedValueOnce({ data: { data: [] } });
    inventoryApi.getInventoryAvailability.mockResolvedValueOnce({ data: { data: null } });
    staffApi.getMyStaffProfile.mockResolvedValueOnce({ data: { data: null } });

    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            {
              _id: 'apt_99',
              appointmentCode: 'APT-9999',
              status: 'BOOKED',
              donorId: {
                donorCode: 'BC-99',
                bloodGroup: 'AB+',
                userId: { firstName: 'Charlie', lastName: 'Brown' }
              }
            }
          ]
        }
      }
    });

    appointmentApi.updateAppointmentStatus.mockResolvedValueOnce({
      data: { success: true }
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('Charlie Brown')).toBeInTheDocument();
    });

    // Click "Check In" button
    const checkInBtn = screen.getByRole('button', { name: /Check In/i });
    fireEvent.click(checkInBtn);

    await waitFor(() => {
      expect(appointmentApi.updateAppointmentStatus).toHaveBeenCalledWith(
        'apt_99',
        'CHECKED_IN',
        expect.any(String)
      );
    });
  });
});