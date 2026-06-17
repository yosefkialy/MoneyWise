/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Heebo', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#1E293B',
        mute: '#64748B',
        line: '#E7E5E0',
        page: '#F7F6F3',
        brand: {
          DEFAULT: '#0F766E',
          dark: '#115E59',
          soft: '#F0FDFA',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(30,41,59,0.06), 0 1px 2px rgba(30,41,59,0.04)',
        pop: '0 10px 38px rgba(30,41,59,0.16)',
      },
    },
  },
  plugins: [],
};
