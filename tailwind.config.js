/** @type {import('tailwindcss').Config} */
// Charte alignée sur le site ZENITH E-Sport : noir violacé, or, Unbounded + Montserrat.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0e0813', 900: '#0e0813', 850: '#120b18', 800: '#170f1f', 700: '#1f1529', 600: '#2a1e37', 500: '#3b2b4b' },
        gold: { DEFAULT: '#e3ad4a', light: '#f7d58b', dark: '#a87a22' },
        violet: { zen: '#9b6bff', deep: '#3a1d5c' },
        bad: '#ef5a5f',
        good: '#3dd68c',
      },
      fontFamily: {
        display: ['Unbounded', 'system-ui', 'sans-serif'],
        sans: ['Montserrat', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
