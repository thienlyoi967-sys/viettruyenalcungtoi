/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#060a1f', 900: '#0b1130', 800: '#10173f', 700: '#1a2260' },
        neon: { 500: '#7c4dff', 400: '#9b7bff', 300: '#b79bff' },
        sky2: { 500: '#3b82f6' }
      },
      fontFamily: { sans: ['Inter', 'Be Vietnam Pro', 'system-ui', 'sans-serif'], script: ['Dancing Script', 'cursive'] },
      boxShadow: { glow: '0 0 24px rgba(124,77,255,.35)' }
    }
  },
  plugins: []
}
