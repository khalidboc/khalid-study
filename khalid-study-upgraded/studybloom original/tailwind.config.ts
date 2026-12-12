import type { Config } from 'tailwindcss';
export default { content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'], theme: { extend: { colors: { ink:'#24213A', muted:'#85839A', lilac:'#7857E8', canvas:'#F7F6FC', mint:'#DDF6EA', peach:'#FFE7DD', butter:'#FFF2C8' }, boxShadow:{soft:'0 12px 40px rgba(48,38,91,.07)'} } }, plugins:[] } satisfies Config;
