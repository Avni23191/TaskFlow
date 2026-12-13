/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#38bdf8',
          hover: '#0284c7',
          dim: '#6cc3eb',
          container: '#0284c7',
        },
        brand: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
        indigo: {
          DEFAULT: '#4f46e5',
          hover: '#4338ca',
          accent: '#6366f1',
        },
        surface: {
          DEFAULT: '#080e1a',
          light: '#f8fafc',
          container: '#0f172a',
          'container-low': '#0b1322',
          'container-high': '#172338',
          'container-highest': '#1e293b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        display: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
        full: '9999px',
      },
      spacing: {
        gutter: '1.5rem',
        'gutter-sm': '1rem',
        margin: '2rem',
        'margin-sm': '1rem',
        'space-xs': '0.25rem',
        'space-sm': '0.5rem',
        'space-md': '0.75rem',
        'space-lg': '1rem',
        'space-xl': '1.5rem',
      },
    },
  },
  plugins: [],
};

