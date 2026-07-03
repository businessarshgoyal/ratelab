/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#070810',
          900: '#0b0d18',
          850: '#0f1120',
          800: '#141728',
          700: '#1c2036',
          600: '#2a2f4a',
        },
        accent: {
          DEFAULT: '#7c5cff',
          soft: '#a78bff',
        },
        good: '#34d99b',
        bad: '#ff5d73',
        warn: '#ffb454',
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px -8px rgba(124,92,255,0.45)',
      },
      keyframes: {
        floatin: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        floatin: 'floatin 0.4s ease-out both',
      },
    },
  },
  plugins: [],
}
