/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7fe',
          100: '#d8ecfc',
          400: '#64b5f6',
          500: '#52a3e8',
          600: '#4ea4f6',
          700: '#3a8ad8',
        },
        tg: {
          lightBg: '#eef2f6',
          darkBg: '#0e1621',
          darkSurface: '#1d2733',
          darkHeader: '#222e3a',
          darkElevated: '#283542',
          darkDivider: '#151e27',
          darkMuted: '#8b9bab',
          darkBubbleOut: '#2b5278',
          darkBubbleIn: '#182533',
          lightBubbleOut: '#eeffde',
        },
      },
    },
  },
  plugins: [],
};
