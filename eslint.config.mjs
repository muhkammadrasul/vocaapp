import coreWebVitals from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', 'next-env.d.ts', 'public/sw.js'] },
  ...coreWebVitals,
  ...typescript,
  {
    // Bu qoidalar ko'chirilgan eski kodda buziladi. Ko'chirishda xulqni o'zgartirmaslik uchun hozircha ogohlantirish;
    // har ekran qayta ishlanganda tozalanadi (docs/PLAN.md).
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
];

export default config;
