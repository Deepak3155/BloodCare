import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FindDonors from '../FindDonors';
import * as donorApi from '../../../features/donor/services/donorApi';
import * as locationService from '../../../services/locationService';

vi.mock('../../../features/donor/services/donorApi');
vi.mock('../../../services/locationService');

const mockDonors = [
  {
    id: 'donor-1',
    displayName: 'Rahul S.',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    city: 'Mumbai',
    state: 'Maharashtra',
    availabilityStatus: 'AVAILABLE',
    emergencyAvailability: true,
    totalDonations: 4,
    bloodGroupVerified: true,
    approximateDistanceKm: 3,
    distanceBand: '< 5 km'
  },
  {
    id: 'donor-2',
    displayName: 'Priya P.',
    bloodGroup: 'A_POSITIVE',
    rhFactor: 'POSITIVE',
    city: 'Pune',
    state: 'Maharashtra',
    availabilityStatus: 'AVAILABLE',
    emergencyAvailability: false,
    totalDonations: 2,
    bloodGroupVerified: false,
    approximateDistanceKm: 125,
    distanceBand: '> 50 km'
  }
];

describe('FindDonors Component - GPS Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    donorApi.searchDonors.mockResolvedValue({
      data: {
        success: true,
        data: {
          items: mockDonors,
          pagination: { page: 1, limit: 20, total: 2, pages: 1 }
        }
      }
    });
  });

  const renderComponent = () => {
    return render(
      <MemoryRouter>
        <FindDonors />
      </MemoryRouter>
    );
  };

  it('renders Find Donors page with "Use My Location" button', async () => {
    renderComponent();

    expect(screen.getByText(/Find Voluntary Blood Donors/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Use My Location/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. Gurugram, Mumbai/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Rahul S.')).toBeInTheDocument();
    });
  });

  it('triggers GPS detection when "Use My Location" is clicked and executes search with coordinates', async () => {
    locationService.detectCurrentLocation.mockResolvedValueOnce({
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    });

    renderComponent();

    const gpsBtn = screen.getByRole('button', { name: /Use My Location/i });
    fireEvent.click(gpsBtn);

    await waitFor(() => {
      expect(locationService.detectCurrentLocation).toHaveBeenCalledTimes(1);
    });

    // Check that city input is updated to detected city
    await waitFor(() => {
      expect(screen.getByDisplayValue('Mumbai')).toBeInTheDocument();
      expect(screen.getByText(/GPS Active:/i)).toBeInTheDocument();
    });

    // Search should have been called with latitude, longitude and sortBy distance
    expect(donorApi.searchDonors).toHaveBeenCalledWith(
      expect.objectContaining({
        city: 'Mumbai',
        latitude: 19.0760,
        longitude: 72.8777,
        sortBy: 'distance'
      })
    );
  });

  it('displays approximate distance on donor cards when returned by API without exposing raw coordinates', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Rahul S.')).toBeInTheDocument();
    });

    // Distance information should be displayed
    expect(screen.getByText(/• ~3 km away/i)).toBeInTheDocument();
    expect(screen.getByText(/• ~125 km away/i)).toBeInTheDocument();

    // Raw coordinates must NEVER be rendered in DOM
    expect(screen.queryByText(/19\.076/)).not.toBeInTheDocument();
    expect(screen.queryByText(/72\.877/)).not.toBeInTheDocument();
  });

  it('shows graceful manual fallback message when location permission is denied', async () => {
    locationService.detectCurrentLocation.mockRejectedValueOnce(
      new Error('Location permission was denied. Please enter your location manually.')
    );

    renderComponent();

    const gpsBtn = screen.getByRole('button', { name: /Use My Location/i });
    fireEvent.click(gpsBtn);

    await waitFor(() => {
      expect(screen.getByText(/Location permission was denied\. Please enter your location manually\./i)).toBeInTheDocument();
    });
  });

  it('allows clearing GPS filter and reverting to standard search', async () => {
    locationService.detectCurrentLocation.mockResolvedValueOnce({
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    });

    renderComponent();

    const gpsBtn = screen.getByRole('button', { name: /Use My Location/i });
    fireEvent.click(gpsBtn);

    await waitFor(() => {
      expect(screen.getByText(/GPS Active:/i)).toBeInTheDocument();
    });

    const clearGpsBtn = screen.getByTitle('Clear GPS location');
    fireEvent.click(clearGpsBtn);

    await waitFor(() => {
      expect(screen.queryByText(/GPS Active:/i)).not.toBeInTheDocument();
    });
  });
});
