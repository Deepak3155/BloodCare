import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MonetaryDonations from '../MonetaryDonations';
import * as api from '../../../features/monetaryDonations/services/monetaryDonationApi';
import useAuthStore from '../../../store/authStore';

// Mock API calls
vi.mock('../../../features/monetaryDonations/services/monetaryDonationApi');
vi.mock('../../../store/authStore');

// Mock Razorpay hook
vi.mock('../../../hooks/useRazorpay', () => ({
  useRazorpay: () => true
}));

const mockDonations = [
  { _id: '1', donationCode: 'MD-123', amount: 5000, currency: 'INR', purpose: 'GENERAL_FUND', status: 'COMPLETED', createdAt: '2023-01-01T00:00:00Z' }
];

describe('MonetaryDonations Payment Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    import.meta.env.VITE_RAZORPAY_KEY_ID = 'rzp_test_key_123';
    useAuthStore.mockReturnValue({
      user: { firstName: 'Rahul', lastName: 'Sharma', email: 'rahul.sharma@example.com', phone: '+91 98765 43210' }
    });
    api.getMonetaryDonations.mockResolvedValue({ data: { data: { donations: mockDonations } } });
    
    // Reset global Razorpay mock
    window.Razorpay = undefined;
  });

  const renderComponent = () => {
    render(
      <BrowserRouter>
        <MonetaryDonations />
      </BrowserRouter>
    );
  };

  it('1. Donation form renders and history is displayed', async () => {
    renderComponent();
    expect(await screen.findByText('MD-123')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Make a Donation/i })).toBeInTheDocument();
  });

  it('2. Invalid amount is rejected', async () => {
    renderComponent();
    fireEvent.click(await screen.findByRole('button', { name: /Make a Donation/i }));
    
    const input = await screen.findByLabelText(/Donation Amount/i);
    const submitBtn = screen.getByRole('button', { name: /Proceed to Payment/i });
    
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.click(submitBtn);
    
    // It should not call the API
    expect(api.createMonetaryDonation).not.toHaveBeenCalled();
  });

  it('3. Valid donation starts correctly, backend order creation is called, and checkout is invoked with safe public config', async () => {
    renderComponent();
    
    // Mock the backend responses
    api.createMonetaryDonation.mockResolvedValueOnce({ data: { data: { _id: 'don123' } } });
    api.initiatePayment.mockResolvedValueOnce({ 
      data: { 
        data: { 
          transaction: { transactionId: 'txn123' }, 
          providerData: { providerOrderId: 'order_123', amount: 5000, currency: 'INR' } 
        } 
      } 
    });
    
    // Mock Razorpay
    const mockOpen = vi.fn();
    const mockOn = vi.fn();
    let capturedOptions = null;
    
    window.Razorpay = vi.fn().mockImplementation(function(options) {
      capturedOptions = options;
      return { open: mockOpen, on: mockOn };
    });

    fireEvent.click(await screen.findByRole('button', { name: /Make a Donation/i }));
    const input = await screen.findByLabelText(/Donation Amount/i);
    fireEvent.change(input, { target: { value: '50' } }); // 50 INR (5000 paise)
    
    const submitBtn = screen.getByRole('button', { name: /Proceed to Payment/i });
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(api.createMonetaryDonation).toHaveBeenCalledWith({
        amount: 5000, // Frontend converts to paise properly
        currency: 'INR',
        purpose: 'GENERAL_FUND'
      });
    });
    
    await waitFor(() => {
      expect(api.initiatePayment).toHaveBeenCalledWith('don123');
    });

    await waitFor(() => {
      expect(window.Razorpay).toHaveBeenCalled();
      expect(mockOpen).toHaveBeenCalled();
    });
    
    // 6. Secret values are not passed to frontend checkout
    expect(capturedOptions.key).toBeDefined(); // Should have public key
    expect(capturedOptions.key).not.toContain('secret'); 
    // Uses backend authoritative amount
    expect(capturedOptions.amount).toBe(5000);
    expect(capturedOptions.order_id).toBe('order_123');
  });

  it('7. Successful Razorpay callback calls backend verification and does not independently mark success', async () => {
    renderComponent();
    
    api.createMonetaryDonation.mockResolvedValueOnce({ data: { data: { _id: 'don123' } } });
    api.initiatePayment.mockResolvedValueOnce({ 
      data: { 
        data: { 
          transaction: { transactionId: 'txn123' }, 
          providerData: { providerOrderId: 'order_123', amount: 5000, currency: 'INR' } 
        } 
      } 
    });
    api.verifyPayment.mockResolvedValueOnce({ data: { data: { transaction: { status: 'SUCCESS' } } } });
    
    let capturedOptions = null;
    window.Razorpay = vi.fn().mockImplementation(function(options) {
      capturedOptions = options;
      return { open: vi.fn(), on: vi.fn() };
    });

    fireEvent.click(await screen.findByRole('button', { name: /Make a Donation/i }));
    fireEvent.change(await screen.findByLabelText(/Donation Amount/i), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /Proceed to Payment/i }));
    
    await waitFor(() => expect(window.Razorpay).toHaveBeenCalled());
    
    // Simulate Razorpay callback
    await capturedOptions.handler({
      razorpay_order_id: 'order_123',
      razorpay_payment_id: 'pay_123',
      razorpay_signature: 'sig_123'
    });
    
    expect(api.verifyPayment).toHaveBeenCalledWith('txn123', {
      providerOrderId: 'order_123',
      providerPaymentId: 'pay_123',
      providerSignature: 'sig_123'
    });
    
    // Refetches history after completion
    expect(api.getMonetaryDonations).toHaveBeenCalledTimes(2); 
  });
  
  it('11. User cancellation renders cancellation state', async () => {
    renderComponent();
    
    api.createMonetaryDonation.mockResolvedValueOnce({ data: { data: { _id: 'don123' } } });
    api.initiatePayment.mockResolvedValueOnce({ 
      data: { data: { transaction: { transactionId: 'txn123' }, providerData: { providerOrderId: 'order_123', amount: 5000, currency: 'INR' } } } 
    });
    
    let capturedOptions = null;
    window.Razorpay = vi.fn().mockImplementation(function(options) {
      capturedOptions = options;
      return { open: vi.fn(), on: vi.fn() };
    });

    fireEvent.click(await screen.findByRole('button', { name: /Make a Donation/i }));
    fireEvent.change(await screen.findByLabelText(/Donation Amount/i), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /Proceed to Payment/i }));
    
    await waitFor(() => expect(window.Razorpay).toHaveBeenCalled());
    
    // Simulate modal dismiss
    capturedOptions.modal.ondismiss();
    
    // It should reload donations to get authoritative PENDING state
    expect(api.getMonetaryDonations).toHaveBeenCalledTimes(2);
  });
});
