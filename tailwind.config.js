/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0a092d',
        s1: '#1b1c4b',
        s2: '#2e3056',
        s3: '#3b3e72',
        line: '#313468',
        brand: '#4255ff',
        brand2: '#7a88ff',
        gold: '#ffcd1f',
        ok: '#18ae79',
        okl: '#2ed39b',
        warn: '#ff8a3d',
        bad: '#ff5d5d',
        mute: '#a8b1d4',
      },
      fontFamily: { sans: ['var(--font-outfit)', 'var(--font-cyrillic)', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
