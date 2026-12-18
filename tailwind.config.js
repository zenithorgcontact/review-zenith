/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0b0b0d', 900: '#0b0b0d', 850: '#0f0f12', 800: '#131316', 700: '#1a1a1f', 600: '#24242b', 500: '#33333c' },
        gold: { DEFAULT: '#d4af37', light: '#f0d27a', dark: '#a8862a' },
        violet: { zen: '#9b6bff' },
        bad: '#e5484d',
        good: '#3dd68c',
      },
      fontFamily: {
        display: ['Oxanium', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
