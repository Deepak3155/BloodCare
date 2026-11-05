const { z } = require('zod');

exports.registerSchema = z.object({
  firstName: z.string().min(2).max(50),
  lastName: z.string().min(2).max(50),
  email: z.string().email().toLowerCase().trim(),
  phone: z.string().min(10).max(15),
  password: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, 'Password must contain at least one uppercase letter, one lowercase letter, and one number.'),
  role: z.string().optional()
});

exports.loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

exports.changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
});

exports.forgotPasswordSchema = z.object({
  email: z.string().email()
});

exports.resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
});