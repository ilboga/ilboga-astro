// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
	// The canonical host: www.ilboga.dev redirects here (deploy/sites/production.caddy).
	site: 'https://ilboga.dev',
	vite: {
		plugins: [tailwindcss()],
	},
	fonts: [
		{
			// Avenue X (Boulevard LAB): only Regular exists, so headings stay at 400 (no synthesized bold).
			provider: fontProviders.local(),
			name: 'Avenue X',
			cssVariable: '--font-avenue',
			fallbacks: ['monospace'],
			options: {
				variants: [{ src: ['./src/fonts/Avenue.otf'], weight: '400', style: 'normal' }],
			},
		},
	],
});
