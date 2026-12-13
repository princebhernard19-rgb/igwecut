// Tailwind mapping for the IgweCut design tokens. Components use utilities such as bg-surface and text-muted, never raw hex.
import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'bg': 'var(--color-bg)',
        'surface': 'var(--color-surface)',
        'surface-raised': 'var(--color-surface-raised)',
        'border': 'var(--color-border)',
        'border-input': 'var(--color-border-input)',
        'text': 'var(--color-text)',
        'text-muted': 'var(--color-text-muted)',
        'accent': 'var(--color-accent)',
        'on-accent': 'var(--color-on-accent)',
        'accent-hover': 'var(--color-accent-hover)',
        'danger': 'var(--color-danger)',
        'on-danger': 'var(--color-on-danger)',
        'success': 'var(--color-success)',
        'warning': 'var(--color-warning)',
        'timeline-bg': 'var(--color-timeline-bg)',
        'track-video': 'var(--color-track-video)',
        'track-audio': 'var(--color-track-audio)',
        'track-text': 'var(--color-track-text)',
        'track-caption': 'var(--color-track-caption)',
        'on-track': 'var(--color-on-track)',
        'playhead': 'var(--color-playhead)',
        'focus-ring': 'var(--color-focus-ring)',
      },
      fontFamily: { sans: ['var(--font-sans)'], mono: ['var(--font-mono)'] },
      fontSize: {
        'xs': ['var(--text-xs)', { lineHeight: 'var(--leading-xs)', fontWeight: 'var(--weight-xs)' }],
        'sm': ['var(--text-sm)', { lineHeight: 'var(--leading-sm)', fontWeight: 'var(--weight-sm)' }],
        'base': ['var(--text-base)', { lineHeight: 'var(--leading-base)', fontWeight: 'var(--weight-base)' }],
        'lg': ['var(--text-lg)', { lineHeight: 'var(--leading-lg)', fontWeight: 'var(--weight-lg)' }],
        'xl': ['var(--text-xl)', { lineHeight: 'var(--leading-xl)', fontWeight: 'var(--weight-xl)' }],
        'display': ['var(--text-display)', { lineHeight: 'var(--leading-display)', fontWeight: 'var(--weight-display)' }],
      },
      borderRadius: {
        'sm': 'var(--radius-sm)',
        'md': 'var(--radius-md)',
        'lg': 'var(--radius-lg)',
        'pill': 'var(--radius-pill)',
      },
      boxShadow: {
        'card': 'var(--shadow-card)',
        'pop': 'var(--shadow-pop)',
      },
      transitionDuration: { fast: 'var(--motion-fast)', base: 'var(--motion-base)' },
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(.2,.8,.2,1)' },
    },
  },
} satisfies Config;
