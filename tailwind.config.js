/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#050505',
        oxblood: { DEFAULT: '#8B1A1A', dim: 'rgba(139,26,26,0.15)', border: 'rgba(139,26,26,0.35)' },
        signal: '#00F0FF',
        ink: { 100: '#ECF0F2', 200: '#C8CDD6', 300: '#9AA0AD', 400: '#6B7280', 500: '#3D4249', 600: '#1E2128' },
        nominal: '#4A8A5A',
        warning: '#E07B00',
        critical: '#FF003C',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Roboto Mono', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '1rem' }],
      },
      letterSpacing: {
        technical: '0.18em',
        military: '0.22em',
        extreme: '0.35em',
      },
      borderWidth: {
        '0.5': '0.5px',
      },
    },
  },
  plugins: [],
};
