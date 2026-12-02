/** @type {import('tailwindcss').Config} */
export default {
  content: ['./client/index.html', './client/src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: { 950: '#0A1F17', 900: '#0F2E22', 800: '#14402F', 700: '#1B5540', 600: '#267351', 100: '#DCE8D8' },
        paper: { DEFAULT: '#EEF2E7', dark: '#E0E8D5' },
        marigold: { DEFAULT: '#F2A900', deep: '#B97700', soft: '#FFE7A8' },
        clay: '#8C3B2A',
        ink: '#10201A',
        leaf: '#9BC27A',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', '"Noto Sans Devanagari"', '"Noto Sans Telugu"', '"Nirmala UI"', 'system-ui', 'sans-serif'],
        sans: ['"Figtree Variable"', '"Noto Sans Devanagari"', '"Noto Sans Telugu"', '"Nirmala UI"', 'system-ui', 'sans-serif'],
      },
      boxShadow: { lift: '0 18px 40px -18px rgba(10,31,23,.45)', soft: '0 2px 0 rgba(10,31,23,.06), 0 10px 30px -20px rgba(10,31,23,.35)' },
      keyframes: {
        marquee: { to: { transform: 'translateX(-50%)' } },
        shimmer: { to: { backgroundPosition: '-200% 0' } },
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        ring: { '0%': { transform: 'scale(1)', opacity: '.6' }, '100%': { transform: 'scale(1.9)', opacity: '0' } },
      },
      animation: { marquee: 'marquee 38s linear infinite', shimmer: 'shimmer 1.6s linear infinite', floaty: 'floaty 4s ease-in-out infinite', ring: 'ring 1.8s ease-out infinite' },
    },
  },
  plugins: [],
};
