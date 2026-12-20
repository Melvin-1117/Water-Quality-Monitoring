import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        page: '#F7F8FA',
        surface: '#FFFFFF',
        border: '#E4E7EC',
        divider: '#EEF0F3',
        ink: {
          DEFAULT: '#101828',
          secondary: '#475467',
          muted: '#596573',
        },
        brand: {
          DEFAULT: '#0B6670',
          hover: '#085159',
          soft: '#E6F2F3',
        },
        status: {
          normal: {
            fg: '#176B43',
            bg: '#E6F4EC',
          },
          warning: {
            fg: '#8A5A00',
            bg: '#FDF0DC',
          },
          alert: {
            fg: '#A93A12',
            bg: '#FCE8E2',
            border: '#E4B1A1',
          },
          offline: {
            fg: '#4B5563',
            bg: '#EEF0F3',
          },
        },
      },
      borderRadius: {
        card: '14px',
      },
    },
  },
  plugins: [],
};

export default config;
