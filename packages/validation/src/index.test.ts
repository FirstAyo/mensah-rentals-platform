import { describe, expect, it } from 'vitest';

import {
  apiEnvironmentSchema,
  staffBootstrapEnvironmentSchema,
  staffOperatorBootstrapEnvironmentSchema,
  staffLoginSchema,
  setCartItemSchema,
  submitCartEnquirySchema,
  submitRentalRequestSchema,
} from './index';

const validRentalRequest = {
  submissionId: 'd62d2fd0-5574-4f75-af63-eec0eaf0e5d1',
  contactFirstName: 'Ama',
  contactLastName: 'Mensah',
  contactEmail: ' AMA@example.com ',
  contactPhone: '+233 20 123 4567',
  companyName: '',
  projectName: 'Community event',
  projectType: 'Event',
  projectLocation: 'Accra',
  fulfillmentMethod: 'PICKUP' as const,
  deliveryAddress: '',
  rentalStartDate: '2026-08-01',
  rentalEndDate: '2026-08-03',
  requestedTimeZone: 'Africa/Accra',
  customerNotes: '',
};

describe('guest rental request validation', () => {
  it('accepts pickup and normalizes optional and email fields', () => {
    expect(submitRentalRequestSchema.parse(validRentalRequest)).toMatchObject({
      contactEmail: 'ama@example.com',
      companyName: null,
      customerNotes: null,
      deliveryAddress: null,
    });
  });

  it('requires a delivery address for either delivery method', () => {
    expect(
      submitRentalRequestSchema.safeParse({
        ...validRentalRequest,
        fulfillmentMethod: 'DELIVERY',
      }).success,
    ).toBe(false);
    expect(
      submitRentalRequestSchema.safeParse({
        ...validRentalRequest,
        fulfillmentMethod: 'DELIVERY_AND_SETUP',
        deliveryAddress: '1 Independence Avenue, Accra',
      }).success,
    ).toBe(true);
  });

  it('rejects invalid or reversed dates and unknown fields', () => {
    expect(
      submitRentalRequestSchema.safeParse({
        ...validRentalRequest,
        rentalStartDate: '2026-02-30',
      }).success,
    ).toBe(false);
    expect(
      submitRentalRequestSchema.safeParse({
        ...validRentalRequest,
        rentalEndDate: '2026-07-31',
      }).success,
    ).toBe(false);
    expect(
      submitRentalRequestSchema.safeParse({
        ...validRentalRequest,
        availableQuantity: 4,
      }).success,
    ).toBe(false);
  });
});

describe('staff login validation', () => {
  it('normalizes valid login input', () => {
    expect(
      staffLoginSchema.parse({
        email: ' Staff.User@Example.COM ',
        password: 'test-password',
      }),
    ).toEqual({
      email: 'staff.user@example.com',
      password: 'test-password',
    });
  });

  it.each([
    { email: 'not-an-email', password: 'test-password' },
    { email: 'staff@example.com', password: '' },
    { email: 'staff@example.com', password: 'x'.repeat(129) },
    { email: 'staff@example.com', password: 'test-password', unexpected: true },
  ])('rejects invalid or unexpected login input', (input) => {
    expect(staffLoginSchema.safeParse(input).success).toBe(false);
  });
});

describe('public rental cart validation', () => {
  it.each([1, 100, 1000])('accepts desired quantity %s', (desiredQuantity) => {
    expect(setCartItemSchema.parse({ desiredQuantity })).toEqual({
      desiredQuantity,
    });
  });

  it.each([0, -1, 1.5, 1001, '5', null])(
    'rejects invalid desired quantity %s',
    (desiredQuantity) => {
      expect(setCartItemSchema.safeParse({ desiredQuantity }).success).toBe(
        false,
      );
    },
  );

  it('rejects unknown cart mutation fields', () => {
    expect(
      setCartItemSchema.safeParse({ desiredQuantity: 2, availableQuantity: 1 })
        .success,
    ).toBe(false);
  });
});

describe('cart enquiry validation', () => {
  it('is stable when normalized optional fields cross the Web BFF', () => {
    const input = {
      additionalEquipment: '',
      company: '',
      contactEmail: 'customer@example.test',
      contactPhone: '+1 604 555 0192',
      customerName: 'Test Customer',
      customerNotes: '',
      fulfilmentMethod: 'PICKUP',
      location: '',
      operationId: '0f2773ba-0a7d-4f39-84f3-5a54f147de52',
      projectName: '',
      rentalEndDate: '2026-09-14',
      rentalStartDate: '2026-09-12',
      website: '',
    };
    const normalized = submitCartEnquirySchema.parse(input);
    expect(normalized).toMatchObject({ company: null, location: null });
    expect(submitCartEnquirySchema.parse(normalized)).toEqual(normalized);
  });
});

describe('authentication environment validation', () => {
  it('accepts an optional qualified SMTP client hostname, not a loopback or URL', () => {
    const base = { DATABASE_URL: 'postgresql://example.invalid/database' };
    expect(
      apiEnvironmentSchema.parse({ ...base, SMTP_EHLO_NAME: '' })
        .SMTP_EHLO_NAME,
    ).toBeUndefined();
    expect(
      apiEnvironmentSchema.parse({
        ...base,
        SMTP_EHLO_NAME: 'srv.example.test',
      }).SMTP_EHLO_NAME,
    ).toBe('srv.example.test');
    for (const invalid of [
      'localhost',
      '127.0.0.1',
      '[127.0.0.1]',
      'https://srv.example.test',
    ]) {
      expect(
        apiEnvironmentSchema.safeParse({ ...base, SMTP_EHLO_NAME: invalid })
          .success,
      ).toBe(false);
    }
  });
  it('defaults feature rollout classification to production-safe behavior', () => {
    const parsed = apiEnvironmentSchema.parse({
      DATABASE_URL: 'postgresql://example.invalid/database',
    });
    expect(parsed.PLATFORM_ENVIRONMENT).toBe('PRODUCTION');
  });

  it('rejects insecure production cookie settings', () => {
    expect(
      apiEnvironmentSchema.safeParse({
        AUTH_COOKIE_SECURE: 'false',
        DATABASE_URL: 'postgresql://example.invalid/database',
        NODE_ENV: 'production',
        STAFF_SESSION_COOKIE_NAME: 'mensah_staff_session',
      }).success,
    ).toBe(false);
  });

  it('validates development bootstrap credentials', () => {
    expect(
      staffBootstrapEnvironmentSchema.safeParse({
        NODE_ENV: 'development',
        STAFF_BOOTSTRAP_EMAIL: 'staff@example.com',
        STAFF_BOOTSTRAP_FIRST_NAME: 'Staff',
        STAFF_BOOTSTRAP_LAST_NAME: 'User',
        STAFF_BOOTSTRAP_PASSWORD: 'long-enough-password',
      }).success,
    ).toBe(true);
  });

  it('requires an explicit matching environment for operator bootstrap', () => {
    const values = {
      NODE_ENV: 'production',
      PLATFORM_ENVIRONMENT: 'STAGING',
      STAFF_BOOTSTRAP_CONFIRM_ENVIRONMENT: 'STAGING',
      STAFF_BOOTSTRAP_EMAIL: 'operator@example.com',
      STAFF_BOOTSTRAP_FIRST_NAME: 'First',
      STAFF_BOOTSTRAP_LAST_NAME: 'Operator',
      STAFF_BOOTSTRAP_PASSWORD: 'a-long-operator-password',
    };
    expect(
      staffOperatorBootstrapEnvironmentSchema.safeParse(values).success,
    ).toBe(true);
    expect(
      staffOperatorBootstrapEnvironmentSchema.safeParse({
        ...values,
        STAFF_BOOTSTRAP_CONFIRM_ENVIRONMENT: 'PRODUCTION',
      }).success,
    ).toBe(false);
  });

  it('accepts safe optional Google Places server configuration and defaults', () => {
    const parsed = apiEnvironmentSchema.parse({
      DATABASE_URL: 'postgresql://example.invalid/database',
      GOOGLE_REVIEWS_LIVE_ENABLED: 'true',
      GOOGLE_PLACES_API_KEY: 'server-only-placeholder',
      GOOGLE_BUSINESS_PLACE_ID: 'ChIJSafePlace123',
      GOOGLE_PLACES_LANGUAGE_CODE: 'en-CA',
      GOOGLE_PLACES_REGION_CODE: 'CA',
      GOOGLE_PLACES_TIMEOUT_MS: '4000',
    });
    expect(parsed).toMatchObject({
      GOOGLE_REVIEWS_LIVE_ENABLED: true,
      GOOGLE_PLACES_LANGUAGE_CODE: 'en-CA',
      GOOGLE_PLACES_REGION_CODE: 'CA',
      GOOGLE_PLACES_TIMEOUT_MS: 4000,
    });
  });

  it('rejects unsafe Google locale and timeout configuration', () => {
    expect(
      apiEnvironmentSchema.safeParse({
        DATABASE_URL: 'postgresql://example.invalid/database',
        GOOGLE_PLACES_LANGUAGE_CODE: '../secret',
        GOOGLE_PLACES_REGION_CODE: 'canada',
        GOOGLE_PLACES_TIMEOUT_MS: '60000',
      }).success,
    ).toBe(false);
  });

  it('validates bounded reporting and observability configuration', () => {
    const parsed = apiEnvironmentSchema.parse({
      DATABASE_URL: 'postgresql://example.invalid/database',
      REPORTING_TIME_ZONE: 'Africa/Accra',
      REPORT_EXPORT_MAX_DAYS: '366',
      REPORT_EXPORT_MAX_ROWS: '10000',
      TRUST_PROXY_REQUEST_ID: 'false',
    });
    expect(parsed).toMatchObject({
      REPORTING_TIME_ZONE: 'Africa/Accra',
      REPORT_EXPORT_MAX_DAYS: 366,
      REPORT_EXPORT_MAX_ROWS: 10_000,
      TRUST_PROXY_REQUEST_ID: false,
    });
    expect(
      apiEnvironmentSchema.safeParse({
        DATABASE_URL: 'postgresql://example.invalid/database',
        REPORTING_TIME_ZONE: 'not/a-time-zone',
      }).success,
    ).toBe(false);
    expect(
      apiEnvironmentSchema.safeParse({
        DATABASE_URL: 'postgresql://example.invalid/database',
        REPORT_EXPORT_MAX_ROWS: '1000000',
      }).success,
    ).toBe(false);
  });

  it('requires complete SMTP credentials when outbound delivery is enabled', () => {
    expect(
      apiEnvironmentSchema.safeParse({
        DATABASE_URL: 'postgresql://example.invalid/database',
        SMTP_ENABLED: 'true',
      }).success,
    ).toBe(false);

    const parsed = apiEnvironmentSchema.parse({
      DATABASE_URL: 'postgresql://example.invalid/database',
      SMTP_ENABLED: 'true',
      SMTP_FROM_EMAIL: 'info@mensahrentals.com',
      SMTP_FROM_NAME: 'Mensah Rentals',
      SMTP_HOST: 'mail.mensahrentals.com',
      SMTP_PASSWORD: 'not-a-real-secret',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'info@mensahrentals.com',
    });

    expect(parsed).toMatchObject({
      SMTP_ENABLED: true,
      SMTP_HOST: 'mail.mensahrentals.com',
      SMTP_PORT: 587,
      SMTP_SECURE: false,
    });
  });

  it.each([undefined, 'production', 'test'])(
    'rejects bootstrap when NODE_ENV is %s',
    (nodeEnvironment) => {
      expect(
        staffBootstrapEnvironmentSchema.safeParse({
          NODE_ENV: nodeEnvironment,
          STAFF_BOOTSTRAP_EMAIL: 'staff@example.com',
          STAFF_BOOTSTRAP_FIRST_NAME: 'Staff',
          STAFF_BOOTSTRAP_LAST_NAME: 'User',
          STAFF_BOOTSTRAP_PASSWORD: 'long-enough-password',
        }).success,
      ).toBe(false);
    },
  );
});
