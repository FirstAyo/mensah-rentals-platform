/* global module, process, require */
// Expo evaluates this configuration with Node's CommonJS loader.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { betaConfig } = require('./config/beta-config.cjs');

module.exports = ({ config }) =>
  process.env.MENSAH_APP_VARIANT === 'beta'
    ? betaConfig(config, process.env.EXPO_PUBLIC_API_URL)
    : config;
