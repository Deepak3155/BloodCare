import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import NotificationCenter from '../NotificationCenter';
import * as notificationApi from '../../../features/notifications/services/notificationApi';

vi.mock('../../../features/notifications/services/notificationApi', () => ({
  getNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn()
}));

const mockItems = [
  {
    _id: 'notif-101',
    title: 'Urgent Blood Appeal: O+ Needed',
    message: 'Emergency request for O+ at CityCare Multispeciality Hospital.',
    type: 'URGENT_REQUEST',
    isRead: false,
    createdAt: new Date().toISOString(),
    urgency: 'CRITICAL'
  },
  {
    _id: 'notif-102',
    title: 'Donation Appointment Confirmed',
    message: 'Your appointment is booked for 26/11/2026.',
    type: 'APPOINTMENT',
    isRead: true,
    createdAt: new Date().toISOString(),
    urgency: 'ROUTINE'
  }
];

describe('Donor NotificationCenter Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationApi.getNotifications.mockResolvedValue({
      data: {
        success: true,
        data: {
          items: mockItems,
          total: 2
        }
      }
    });
    notificationApi.getUnreadCount.mockResolvedValue({
      data: { success: true, data: { count: 1 } }
    });
    notificationApi.markAsRead.mockResolvedValue({ data: { success: true } });
    notificationApi.markAllAsRead.mockResolvedValue({ data: { success: true } });
  });

  it('renders Notification Centre header and notifications list', async () => {
    render(
      <BrowserRouter>
        <NotificationCenter />
      </BrowserRouter>
    );

    expect(screen.getByText(/Notification Centre/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Urgent Blood Appeal: O\+ Needed/i)).toBeInTheDocument();
      expect(screen.getByText(/Donation Appointment Confirmed/i)).toBeInTheDocument();
    });
  });

  it('filters notifications by Unread status', async () => {
    render(
      <BrowserRouter>
        <NotificationCenter />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Urgent Blood Appeal: O\+ Needed/i)).toBeInTheDocument();
    });

    const unreadTab = screen.getByRole('button', { name: /^Unread/i });
    fireEvent.click(unreadTab);

    // Urgent should be visible (isRead: false)
    expect(screen.getByText(/Urgent Blood Appeal: O\+ Needed/i)).toBeInTheDocument();
  });

  it('handles mark all as read action', async () => {
    render(
      <BrowserRouter>
        <NotificationCenter />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Mark all as read/i)).toBeInTheDocument();
    });

    const markAllBtn = screen.getByText(/Mark all as read/i);
    fireEvent.click(markAllBtn);

    expect(notificationApi.markAllAsRead).toHaveBeenCalled();
  });
});
