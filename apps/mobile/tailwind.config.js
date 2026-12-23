/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff7ed',
          500: '#b55f00',
          600: '#994f00',
          700: '#7a3f00',
        },
      },
    },
  },
  plugins: [],
};
