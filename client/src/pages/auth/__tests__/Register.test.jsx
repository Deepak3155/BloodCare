import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Register from '../Register';
import useAuthStore from '../../../store/authStore';

vi.mock('../../../store/authStore');

describe('Donor Registration Component', () => {
  const mockRegister = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.mockReturnValue({
      register: mockRegister,
      isLoading: false
    });
  });

  const renderComponent = () => {
    return render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>
    );
  };

  it('renders original registration layout with essential fields', () => {
    renderComponent();

    expect(screen.getByText(/Create an Account/i)).toBeInTheDocument();
    expect(screen.getByText(/Join the donor network and help save lives/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/First Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Last Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Phone Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Date of Birth/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Blood Group/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Confirm Password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Terms and Conditions/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Privacy Policy/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Register as Donor/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign in/i })).toBeInTheDocument();
  });

  it('rejects submission and displays field validation messages when inputs are empty', async () => {
    renderComponent();

    const submitBtn = screen.getByRole('button', { name: /Register as Donor/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/First name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Last name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Invalid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/Invalid phone number/i)).toBeInTheDocument();
      expect(screen.getByText(/Date of birth is required/i)).toBeInTheDocument();
    });

    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('enforces 18+ age requirement for donor registration', async () => {
    renderComponent();

    // Set DOB to 15 years ago
    const underAgeDate = new Date();
    underAgeDate.setFullYear(underAgeDate.getFullYear() - 15);
    const dobString = underAgeDate.toISOString().split('T')[0];

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Priya' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Verma' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'priya.verma@example.com' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/Date of Birth/i), { target: { value: dobString } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'Secret123' } });
    fireEvent.change(screen.getByLabelText(/^Confirm Password/i), { target: { value: 'Secret123' } });
    fireEvent.click(screen.getByLabelText(/Terms and Conditions/i));
    fireEvent.click(screen.getByLabelText(/Privacy Policy/i));

    const submitBtn = screen.getByRole('button', { name: /Register as Donor/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Must be at least 18 years old/i)).toBeInTheDocument();
    });

    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('allows password visibility to be toggled', () => {
    renderComponent();

    const passwordInput = screen.getByLabelText(/^Password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByLabelText(/Show password/i);
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByLabelText(/Hide password/i));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('submits valid registration and displays original registration successful screen', async () => {
    mockRegister.mockResolvedValueOnce({ success: true });
    renderComponent();

    // Set valid DOB (25 years ago)
    const validDob = new Date();
    validDob.setFullYear(validDob.getFullYear() - 25);
    const dobString = validDob.toISOString().split('T')[0];

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Rahul' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Sharma' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'rahul.sharma@example.com' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/Date of Birth/i), { target: { value: dobString } });
    fireEvent.change(screen.getByLabelText(/Blood Group/i), { target: { value: 'O_POSITIVE' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'StrongPass1' } });
    fireEvent.change(screen.getByLabelText(/^Confirm Password/i), { target: { value: 'StrongPass1' } });
    fireEvent.click(screen.getByLabelText(/Terms and Conditions/i));
    fireEvent.click(screen.getByLabelText(/Privacy Policy/i));

    const submitBtn = screen.getByRole('button', { name: /Register as Donor/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        firstName: 'Rahul',
        lastName: 'Sharma',
        email: 'rahul.sharma@example.com',
        phone: '9876543210',
        dateOfBirth: dobString,
        bloodGroup: 'O_POSITIVE',
        password: 'StrongPass1',
        role: 'DONOR'
      });
    });

    await waitFor(() => {
      expect(screen.getByText(/Registration Successful!/i)).toBeInTheDocument();
      expect(screen.getByText(/Proceed to Sign In/i)).toBeInTheDocument();
    });
  });

  it('displays server error banner if registration fails', async () => {
    mockRegister.mockResolvedValueOnce({
      success: false,
      error: 'Email already in use'
    });
    renderComponent();

    const validDob = new Date();
    validDob.setFullYear(validDob.getFullYear() - 22);
    const dobString = validDob.toISOString().split('T')[0];

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Rahul' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Sharma' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'existing@example.com' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/Date of Birth/i), { target: { value: dobString } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'StrongPass1' } });
    fireEvent.change(screen.getByLabelText(/^Confirm Password/i), { target: { value: 'StrongPass1' } });
    fireEvent.click(screen.getByLabelText(/Terms and Conditions/i));
    fireEvent.click(screen.getByLabelText(/Privacy Policy/i));

    fireEvent.click(screen.getByRole('button', { name: /Register as Donor/i }));

    await waitFor(() => {
      expect(screen.getByText(/Email already in use/i)).toBeInTheDocument();
    });
  });
});
