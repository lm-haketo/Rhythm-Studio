/** @type {import('tailwindcss').Config} */
const c = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './signin.html', './signup.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        well: c('well'),
        canvas: c('canvas'),
        panel: c('panel'),
        elevated: c('elevated'),
        hover: c('hover'),
        line: c('line'),
        ink: c('ink'),
        'ink-2': c('ink-2'),
        'ink-3': c('ink-3'),
        beat: c('beat'),
        ok: c('ok'),
        warn: c('warn'),
        danger: c('danger'),
        info: c('info'),
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: { studio: '10px', panel: '8px' },
      boxShadow: {
        studio: '0 8px 30px -12px rgb(0 0 0 / 0.7)',
        glow: '0 0 0 1px rgb(var(--c-beat) / 0.5), 0 0 18px -4px rgb(var(--c-beat) / 0.45)',
      },
    },
  },
  plugins: [],
};
