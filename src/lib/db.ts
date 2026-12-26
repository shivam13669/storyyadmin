/**
 * Legacy frontend database removed.
 *
 * The application uses the backend API for database operations.
 * Keep this type here because AdminDashboard imports it for TypeScript
 * checking only; it has no runtime database or authentication behavior.
 */
export interface User {
  id: number;
  fullName: string;
  email: string;
  password: string; // hashed
  mobileNumber: string;
  countryCode: string;
  role: 'user' | 'admin';
  signupDate: string;
  testimonialAllowed: boolean;
  isSuspended: boolean;
}
