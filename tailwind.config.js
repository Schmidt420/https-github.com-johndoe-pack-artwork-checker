/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        serif: ['Fraunces', 'Georgia', 'serif'],
      },
      colors: {
        ink: {
          950: '#141312',
          900: '#1f1d1b',
          700: '#4a4641',
          500: '#746e66',
          300: '#b7b0a6',
          200: '#d9d3ca',
          100: '#ece8e1',
          50: '#f6f4f0',
        },
        brand: {
          700: '#1e3a2f',
          600: '#274c3e',
          500: '#2f5d4b',
          100: '#e2ece7',
          50: '#f1f6f3',
        },
        amberwarn: {
          700: '#92400e',
          100: '#fef3c7',
        },
        crimson: {
          700: '#9f1239',
          600: '#be123c',
          100: '#ffe4e6',
          50: '#fff1f2',
        },
      },
    },
  },
  plugins: [],
};
