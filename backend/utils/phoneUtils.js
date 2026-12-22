import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

/**
 * Validate mobile number length and prefix for a given ISO country code using libphonenumber-js/max.
 * Matches frontend validation rules (accepts MOBILE and FIXED_LINE_OR_MOBILE).
 */
export function validateMobileNumber(mobileNumber, countryCode) {
  const digits = String(mobileNumber ?? '').replace(/\D/g, '');
  if (!digits) {
    return {
      valid: false,
      error: 'Mobile number is required.',
      code: 'INVALID_MOBILE_NUMBER',
    };
  }

  const rawCode = String(countryCode ?? '').trim().replace(/^\+/, '').toUpperCase();
  const cc = rawCode === 'UK' ? 'GB' : rawCode;
  if (!cc || cc.length !== 2) {
    return {
      valid: false,
      error: 'Please provide a valid country code.',
      code: 'INVALID_COUNTRY_CODE',
    };
  }

  try {
    const phoneNumber = parsePhoneNumberFromString(digits, cc);
    const type = phoneNumber?.getType();
    const isValidMobile =
      Boolean(phoneNumber && phoneNumber.isValid()) &&
      (type === 'MOBILE' || type === 'FIXED_LINE_OR_MOBILE');

    if (!isValidMobile) {
      return {
        valid: false,
        error: `Please enter a valid mobile number for ${cc}.`,
        code: 'INVALID_MOBILE_NUMBER',
      };
    }

    return { valid: true, normalized: digits, countryCode: cc };
  } catch {
    return {
      valid: false,
      error: `Please enter a valid mobile number for ${cc}.`,
      code: 'INVALID_MOBILE_NUMBER',
    };
  }
}
