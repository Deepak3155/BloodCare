import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import LocationPicker from '../LocationPicker';
import * as locationService from '../../../services/locationService';

vi.mock('../../../services/locationService', () => ({
  detectCurrentLocation: vi.fn(),
  formatCoordinates: vi.fn((lat, lon) => `${lat}° N, ${lon}° E`)
}));

describe('LocationPicker Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders trigger button with default label', () => {
    render(<LocationPicker onLocationConfirmed={vi.fn()} />);
    expect(screen.getByRole('button', { name: /detect my location/i })).toBeInTheDocument();
  });

  it('displays detected location preview upon successful detection and requires confirmation', async () => {
    const mockLocation = {
      city: 'Mysuru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '570001',
      latitude: 12.2958,
      longitude: 76.6394,
      formattedAddress: 'Mysuru Palace, Mysuru'
    };
    locationService.detectCurrentLocation.mockResolvedValueOnce(mockLocation);

    const onConfirmed = vi.fn();
    render(<LocationPicker onLocationConfirmed={onConfirmed} />);

    const detectBtn = screen.getByRole('button', { name: /detect my location/i });
    fireEvent.click(detectBtn);

    await waitFor(() => {
      expect(screen.getByText(/location detected – please confirm/i)).toBeInTheDocument();
      expect(screen.getByText('Mysuru')).toBeInTheDocument();
      expect(screen.getByText('570001')).toBeInTheDocument();
    });

    // onConfirmed must NOT be called before user clicks confirm
    expect(onConfirmed).not.toHaveBeenCalled();

    // User clicks "Confirm & Fill Address"
    const confirmBtn = screen.getByRole('button', { name: /confirm & fill address/i });
    fireEvent.click(confirmBtn);

    expect(onConfirmed).toHaveBeenCalledTimes(1);
    expect(onConfirmed).toHaveBeenCalledWith(mockLocation);
    expect(screen.getByText(/location confirmed: mysuru, karnataka/i)).toBeInTheDocument();
  });

  it('shows error banner with manual entry fallback when GPS permission is denied', async () => {
    locationService.detectCurrentLocation.mockRejectedValueOnce(
      new Error('Location permission was denied. Please enable location permissions in your browser or enter your address manually.')
    );

    render(<LocationPicker onLocationConfirmed={vi.fn()} />);

    const detectBtn = screen.getByRole('button', { name: /detect my location/i });
    fireEvent.click(detectBtn);

    await waitFor(() => {
      expect(screen.getByText(/location permission was denied/i)).toBeInTheDocument();
      expect(screen.getByText(/you can comfortably type your location details into the form fields below/i)).toBeInTheDocument();
    });
  });

  it('allows user to dismiss detected preview and enter manually', async () => {
    const mockLocation = {
      city: 'Hubballi',
      state: 'Karnataka',
      latitude: 15.3647,
      longitude: 75.1240
    };
    locationService.detectCurrentLocation.mockResolvedValueOnce(mockLocation);

    const onConfirmed = vi.fn();
    render(<LocationPicker onLocationConfirmed={onConfirmed} />);

    fireEvent.click(screen.getByRole('button', { name: /detect my location/i }));

    await waitFor(() => {
      expect(screen.getByText('Hubballi')).toBeInTheDocument();
    });

    // Click "Enter Manually" to dismiss
    const manualBtn = screen.getByRole('button', { name: /enter manually/i });
    fireEvent.click(manualBtn);

    expect(screen.queryByText(/location detected – please confirm/i)).not.toBeInTheDocument();
    expect(onConfirmed).not.toHaveBeenCalled();
  });
});
