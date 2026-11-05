import '@testing-library/jest-dom';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

// Mock environment variables for tests
import.meta.env.VITE_RAZORPAY_KEY_ID = 'rzp_test_mock';
