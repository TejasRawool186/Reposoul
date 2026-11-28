import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── Base surfaces ──────────────────────────────────────────────
        background: '#09090B',
        surface:    '#121216',
        elevated:   '#1B1A20',
        border:     '#2A2630',
        'border-subtle': '#1E1C23',

        // ── Accent — ember / phoenix ───────────────────────────────────
        primary:        '#F97316',
        'primary-hover': '#EA6C10',
        secondary:      '#FB923C',
        tertiary:       '#FCD34D',

        // ── Blood / horror accents ─────────────────────────────────────
        blood:        '#991B1B',
        'blood-light': '#DC2626',

        // ── Text hierarchy ─────────────────────────────────────────────
        'text-primary':   '#E7E5E4',
        'text-secondary': '#A8A29E',
        'text-muted':     '#57534E',

        // ── Status ─────────────────────────────────────────────────────
        success: '#65A30D',
        warning: '#CA8A04',
        error:   '#DC2626',

        // ── Tombstone palette (from github-graveyard reference) ────────
        'tomb-mist':    '#a4adb2',
        'tomb-mint':    '#b7ef9e',
        'tomb-pumpkin': '#f06a3a',
        'tomb-bone':    '#f4ecdf',
        'tomb-lilac':   '#cdbdf3',
        'tomb-haze':    '#8fa2ab',
      },

      fontFamily: {
        display: ["'IM Fell English'", 'Georgia', "'Times New Roman'", 'serif'],
        sans:    ["'Inter'", 'system-ui', "'Segoe UI'", 'sans-serif'],
        mono:    ["'JetBrains Mono'", "'Cascadia Code'", "'Fira Code'", 'Menlo', 'monospace'],
      },

      backgroundImage: {
        'phoenix-rise': 'linear-gradient(to top right, #F97316 0%, #FB923C 60%, #FCD34D 100%)',
        'ember-glow':   'radial-gradient(ellipse at bottom, rgba(249,115,22,0.3) 0%, transparent 70%)',
        'crypt-glow':   'radial-gradient(ellipse at top, rgba(153,27,27,0.12) 0%, transparent 60%)',
        'card-glow':    'radial-gradient(ellipse at top left, rgba(249,115,22,0.06) 0%, transparent 60%)',
      },

      borderRadius: {
        DEFAULT: '6px',
        sm:  '3px',
        md:  '6px',
        lg:  '10px',
        xl:  '16px',
        pill: '999px',
      },

      boxShadow: {
        glow:       '0 0 20px rgba(249,115,22,0.15), 0 0 40px rgba(249,115,22,0.05)',
        'glow-sm':  '0 0 8px rgba(249,115,22,0.12)',
        'crypt':    '0 0 30px rgba(153,27,27,0.2)',
        card:       '0 1px 3px rgba(0,0,0,0.6), 0 2px 8px rgba(0,0,0,0.4)',
      },

      animation: {
        'spin-slow':   'spin 3s linear infinite',
        'pulse-glow':  'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
        'fade-in':     'fadeIn 0.3s ease-in-out',
        'slide-up':    'slideUp 0.3s ease-out',
        'rise':        'rise 0.8s cubic-bezier(0.2,0.9,0.25,1.1) both',
        'float':       'float 5s ease-in-out infinite',
        'soul-bob':    'soulBob 4s ease-in-out infinite',
        'flicker':     'flicker 8s ease-in-out infinite',
        'scan':        'scan 6s linear infinite',
      },

      keyframes: {
        fadeIn:   { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp:  { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        rise:     { '0%': { opacity: '0', transform: 'translateY(40px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        float:    { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        soulBob:  { '0%, 100%': { transform: 'translateY(0) rotate(-1deg)' }, '50%': { transform: 'translateY(-6px) rotate(1deg)' } },
        flicker:  { '0%,96%,100%': { opacity: '1' }, '97%': { opacity: '0.85' }, '98%': { opacity: '1' }, '99%': { opacity: '0.9' } },
        scan:     { '0%': { transform: 'translateY(-20%)' }, '100%': { transform: 'translateY(120vh)' } },
      },
    },
  },
  plugins: [],
};

export default config;
