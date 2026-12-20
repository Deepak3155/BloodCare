import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import NetworkMap from '../NetworkMap';
import * as apiModule from '../../../services/api';

vi.mock('../../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn()
  }
}));

const mockFacilities = [
  {
    id: 'fac-bb-01',
    name: 'LifeLine Blood Centre',
    type: 'BLOOD_BANK',
    typeLabel: 'Blood Bank',
    registrationNumber: 'BB-MUM-2026-001',
    licenseNumber: 'LIC-MH-BB-0412',
    address: '14 Andheri Link Road, Andheri West',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    postalCode: '400053',
    latitude: 19.1136,
    longitude: 72.8697,
    phone: '+91 22 2673 4500',
    email: 'contact@lifelineblood.in',
    operatingHours: '24/7 Transfusion & Storage',
    status: 'ACTIVE'
  },
  {
    id: 'fac-hosp-01',
    name: 'CityCare Multispeciality Hospital',
    type: 'HOSPITAL',
    typeLabel: 'Hospital',
    registrationNumber: 'HOSP-GGM-001',
    licenseNumber: null,
    address: 'Sector 44, Institutional Area',
    city: 'Gurugram',
    state: 'Haryana',
    country: 'India',
    postalCode: '122003',
    latitude: 28.4485,
    longitude: 77.0707,
    phone: '+91 124 499 1100',
    email: 'contact@citycarehospital.in',
    operatingHours: '24/7 Emergency Care',
    status: 'ACTIVE'
  }
];

describe('NetworkMap & IndiaNetworkMap Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiModule.default.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          total: 2,
          facilities: mockFacilities,
          disclaimer: 'Academic Demonstration'
        }
      }
    });
  });

  it('renders the network map header and key metrics', async () => {
    render(
      <BrowserRouter>
        <NetworkMap />
      </BrowserRouter>
    );

    expect(screen.getByText(/India Blood Bank & Hospital Network Map/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified GPS Data/i)).toBeInTheDocument();
  });

  it('filters facilities by type when clicking filter buttons', async () => {
    render(
      <BrowserRouter>
        <NetworkMap />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/LifeLine Blood Centre/i).length).toBeGreaterThan(0);
    });

    // Click Blood Banks filter
    const bloodBankBtn = screen.getByRole('button', { name: /^Blood Banks$/i });
    fireEvent.click(bloodBankBtn);

    // LifeLine Blood Centre should still be visible
    expect(screen.getAllByText(/LifeLine Blood Centre/i).length).toBeGreaterThan(0);
  });

  it('displays verified coordinates and address for selected facility', async () => {
    render(
      <BrowserRouter>
        <NetworkMap />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/LifeLine Blood Centre/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/14 Andheri Link Road/i)).toBeInTheDocument();
      expect(screen.getByText(/400053/i)).toBeInTheDocument();
      expect(screen.getAllByText(/OpenStreetMap/i).length).toBeGreaterThan(0);
    });
  });
});
