/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#f7f8fa',
          card: '#ffffff',
          dark: '#0f1115',
          darkCard: '#171a21',
        },
        brand: {
          50: '#eef4ff',
          100: '#d9e6ff',
          400: '#5b8def',
          500: '#3866f2',
          600: '#274bd6',
          700: '#1e3aa8',
        },
        agent: {
          planner: '#8b5cf6',
          execution: '#3866f2',
          validation: '#0ea5a3',
          recovery: '#f59e0b',
          monitoring: '#64748b',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 17, 21, 0.06), 0 1px 3px rgba(15, 17, 21, 0.08)',
      },
    },
  },
  plugins: [],
};
