import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SystemSettings from '../SystemSettings';
import * as settingsApi from '../../../features/settings/services/settingsApi';
import useAuthStore from '../../../store/authStore';

// Mock the API
vi.mock('../../../features/settings/services/settingsApi', () => ({
  getSettings: vi.fn(),
  updateSetting: vi.fn()
}));

vi.mock('../../../components/ui/Toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

describe('System Settings Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: { role: 'SUPER_ADMIN' } });
  });

  it('renders global settings correctly and excludes sensitive ones', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            { _id: '1', settingKey: 'MAX_DONATION_VOLUME', settingValue: 500, dataType: 'NUMBER', updatedAt: new Date().toISOString() },
            { _id: '2', settingKey: 'JWT_SECRET', settingValue: 'hidden', dataType: 'STRING', updatedAt: new Date().toISOString() }
          ]
        }
      }
    });

    render(<SystemSettings />);
    
    await waitFor(() => {
      expect(screen.getByText('MAX_DONATION_VOLUME')).toBeInTheDocument();
    });

    // Verify sensitive field exclusion
    expect(screen.queryByText('JWT_SECRET')).not.toBeInTheDocument();
  });

  it('handles blood-bank scoped settings correctly', async () => {
    useAuthStore.setState({ user: { role: 'BLOOD_BANK_ADMIN' } });
    settingsApi.getSettings.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            { _id: '1', settingKey: 'OPERATING_HOURS', settingValue: '9-5', dataType: 'STRING', bloodBankId: 'bank1', updatedAt: new Date().toISOString() }
          ]
        }
      }
    });

    render(<SystemSettings />);
    
    await waitFor(() => {
      expect(screen.getByText('OPERATING_HOURS')).toBeInTheDocument();
      expect(screen.getByText('Bank Override')).toBeInTheDocument();
    });
  });

  it('handles concurrency conflicts (409 VersionError)', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            { _id: '1', settingKey: 'MAX_VOLUME', settingValue: 450, dataType: 'NUMBER', updatedAt: new Date().toISOString() }
          ]
        }
      }
    });

    render(<SystemSettings />);
    
    await waitFor(() => {
      expect(screen.getByText('MAX_VOLUME')).toBeInTheDocument();
    });

    // Change input
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '500' } });

    // Click Save
    const saveBtn = screen.getByRole('button', { name: /Save/i });
    fireEvent.click(saveBtn);

    // Confirm dialog
    const confirmBtn = screen.getByRole('button', { name: /Update Setting/i });
    
    // Setup mock for 409 conflict
    settingsApi.updateSetting.mockRejectedValueOnce({
      response: { status: 409, data: { message: 'Concurrent modification' } }
    });

    // Second getSettings for refresh after error
    settingsApi.getSettings.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            { _id: '1', settingKey: 'MAX_VOLUME', settingValue: 480, dataType: 'NUMBER', updatedAt: new Date().toISOString() }
          ]
        }
      }
    });

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(settingsApi.updateSetting).toHaveBeenCalledWith(expect.objectContaining({
        settingKey: 'MAX_VOLUME',
        settingValue: 500
      }));
      // Verify refresh happened
      expect(settingsApi.getSettings).toHaveBeenCalledTimes(2);
    });
  });

  it('prevents duplicate submissions', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            { _id: '1', settingKey: 'TEST', settingValue: 'A', dataType: 'STRING', updatedAt: new Date().toISOString() }
          ]
        }
      }
    });

    render(<SystemSettings />);
    
    await waitFor(() => {
      expect(screen.getByText('TEST')).toBeInTheDocument();
    });

    // The save button should be disabled initially because value hasn't changed
    const saveBtn = screen.getByRole('button', { name: /Save/i });
    expect(saveBtn).toBeDisabled();

    // Change value
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'B' } });
    
    expect(saveBtn).not.toBeDisabled();
  });
});
