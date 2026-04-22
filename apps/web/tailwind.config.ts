import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#0b1020',
        card: '#121832',
        border: '#1f2747',
      },
    },
  },
  plugins: [],
};

export default config;
