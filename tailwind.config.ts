import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-base)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        line: 'var(--border-subtle)',
        'line-neon': 'var(--border-neon)',
        neon: {
          DEFAULT: 'var(--accent-neon)',
          soft: 'var(--accent-neon-soft)',
          cobalt: 'var(--accent-cobalt)',
        },
        txt: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
        status: {
          success: 'var(--status-success)',
          warning: 'var(--status-warning)',
          danger: 'var(--status-danger)',
        },
      },
      fontFamily: {
        display: ['var(--font-inter)', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['var(--font-inter)', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 10px 26px -10px rgba(29, 78, 216, 0.25), 0 4px 12px -4px rgba(15, 23, 42, 0.1)',
        'neon-sm': '0 6px 16px -6px rgba(29, 78, 216, 0.22)',
        'neon-lg': '0 18px 40px -14px rgba(29, 78, 216, 0.28), 0 8px 20px -8px rgba(15, 23, 42, 0.12)',
        float: '0 16px 38px -14px rgba(15, 23, 42, 0.18)',
        surface: '0 12px 32px -16px rgba(15, 23, 42, 0.12)',
        soft: '0 6px 18px -8px rgba(15, 23, 42, 0.1)',
      },
      backgroundImage: {
        'radial-neon':
          'radial-gradient(ellipse 70% 55% at 50% -12%, rgba(0, 212, 255, 0.15), rgba(37, 99, 235, 0.06) 45%, transparent 78%)',
      },
    },
  },
  plugins: [],
};

export default config;
