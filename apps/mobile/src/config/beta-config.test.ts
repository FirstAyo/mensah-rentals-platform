import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { betaConfig } = createRequire(import.meta.url)(
  '../../config/beta-config.cjs',
);

describe('installable beta config', () => {
  it('uses separate app identifiers without dropping existing platform config', () => {
    const original = {
      ios: { supportsTablet: true },
      android: { predictiveBackGestureEnabled: true },
    };
    expect(
      betaConfig(original, 'https://api-mobile-beta.mensahrentals.com'),
    ).toMatchObject({
      name: 'Mensah Rentals Beta',
      scheme: 'mensahrentals-beta',
      ios: {
        bundleIdentifier: 'com.mensahrentals.mobile.beta',
        supportsTablet: true,
      },
      android: {
        package: 'com.mensahrentals.mobile.beta',
        predictiveBackGestureEnabled: true,
      },
    });
  });

  it.each([
    undefined,
    'http://192.168.1.67:4000',
    'https://api.mensahrentals.com',
    'https://api-staging.mensahrentals.com',
    'https://user:password@api-mobile-beta.mensahrentals.com',
    'https://api-mobile-beta.mensahrentals.com/health',
  ])('rejects %s', (url) => {
    expect(() => betaConfig({}, url)).toThrow();
  });
});
