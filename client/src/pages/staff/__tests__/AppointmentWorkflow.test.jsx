import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AppointmentList from '../appointments/AppointmentList';
import * as appointmentApi from '../../../features/appointments/services/appointmentApi';
import * as screeningApi from '../../../features/screening/services/screeningApi';

vi.mock('../../../features/appointments/services/appointmentApi', () => ({
  listAppointments: vi.fn(),
  updateAppointmentStatus: vi.fn()
}));

vi.mock('../../../features/screening/services/screeningApi', () => ({
  createScreening: vi.fn()
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

describe('Appointment Workflow Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state then empty state', async () => {
    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: { data: { items: [] } }
    });

    render(<AppointmentList />);
    
    expect(screen.getByText('Loading appointments...')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(screen.getByText('No appointments found')).toBeInTheDocument();
    });
  });

  it('renders appointments and allows check-in', async () => {
    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            {
              _id: 'apt1',
              appointmentCode: 'APT-123',
              donorId: { userId: { firstName: 'Rahul', lastName: 'Sharma', phone: '+91 98765 43210' } },
              appointmentDate: '2026-10-15T00:00:00Z',
              startTime: '10:00',
              status: 'CONFIRMED'
            }
          ]
        }
      }
    });

    appointmentApi.updateAppointmentStatus.mockResolvedValueOnce({});
    // Reload mock for after update
    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: { data: { items: [] } }
    });

    render(<AppointmentList />);

    await waitFor(() => {
      expect(screen.getByText('APT-123')).toBeInTheDocument();
    });

    const checkInBtn = screen.getByRole('button', { name: /Check In/i });
    fireEvent.click(checkInBtn);

    await waitFor(() => {
      expect(appointmentApi.updateAppointmentStatus).toHaveBeenCalledWith('apt1', 'CHECKED_IN');
    });
  });

  it('allows starting screening from CHECKED_IN state', async () => {
    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            {
              _id: 'apt2',
              appointmentCode: 'APT-999',
              donorId: { userId: { firstName: 'Priya' } },
              appointmentDate: '2026-10-15T00:00:00Z',
              startTime: '11:00',
              status: 'CHECKED_IN'
            }
          ]
        }
      }
    });

    screeningApi.createScreening.mockResolvedValueOnce({});
    appointmentApi.listAppointments.mockResolvedValueOnce({
      data: { data: { items: [] } }
    });

    render(<AppointmentList />);

    await waitFor(() => {
      expect(screen.getByText('Start Screening')).toBeInTheDocument();
    });

    const screenBtn = screen.getByRole('button', { name: /Start Screening/i });
    fireEvent.click(screenBtn);

    await waitFor(() => {
      expect(screeningApi.createScreening).toHaveBeenCalledWith({ appointmentId: 'apt2' });
    });
  });
});
