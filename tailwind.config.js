/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // qiymatlar src/index.css da: qorong'i va yorug' mavzu
      colors: Object.fromEntries(
        ['bg', 's1', 's2', 's3', 'line', 'brand', 'brand2', 'gold', 'ok', 'okl', 'warn', 'bad', 'mute', 'fg', 'fg2', 'page', 'card', 'track', 'sel', 'goodbg', 'badbg', 'warnbg', 'hero', 'herocard', 'heroline', 'glyph'].map((n) => [n, `rgb(var(--${n}) / <alpha-value>)`])
      ),
      fontFamily: { sans: ['var(--font-outfit)', 'var(--font-cyrillic)', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
