/* global module, URL */

function betaConfig(config, apiUrl) {
  let origin;
  try {
    origin = new URL(apiUrl);
  } catch {
    throw new Error('Preview builds need a dedicated HTTPS beta API origin.');
  }

  if (
    origin.origin !== 'https://api-mobile-beta.mensahrentals.com' ||
    origin.username ||
    origin.password ||
    origin.pathname !== '/' ||
    origin.search ||
    origin.hash
  ) {
    throw new Error(
      'Preview builds must use https://api-mobile-beta.mensahrentals.com. Do not use the local or production API.',
    );
  }

  return {
    ...config,
    name: 'Mensah Rentals Beta',
    scheme: 'mensahrentals-beta',
    android: { ...config.android, package: 'com.mensahrentals.mobile.beta' },
    ios: { ...config.ios, bundleIdentifier: 'com.mensahrentals.mobile.beta' },
  };
}

module.exports = { betaConfig };
