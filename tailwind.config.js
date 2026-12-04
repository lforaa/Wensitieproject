/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        body: ['Newsreader', 'Georgia', 'serif'],
      },
      colors: {
        // Koyu harita paletine uyumlu, krem + terrakota vurgu
        cream: {
          50: '#fbf7f0',
          100: '#f5ecdd',
          200: '#ead9bf',
        },
        terracotta: {
          400: '#f87171',
          500: '#dc2626',
          600: '#b91c1c',
        },
        neon: {
          400: '#5ad1c7',
          500: '#2bb6a8',
        },
        ink: {
          900: '#0b0f14',
          800: '#11161d',
          700: '#1a212b',
          600: '#26303d',
          500: '#3a4654',
          400: '#5b6877',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.08), 0 8px 24px -12px rgba(0,0,0,0.18)',
        glow: '0 0 0 1px rgba(90,209,199,0.25), 0 8px 30px -8px rgba(90,209,199,0.35)',
      },
    },
  },
  plugins: [],
};
