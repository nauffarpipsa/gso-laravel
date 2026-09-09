import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
    // WAMP sirve en /laravel/gso-laravel/public; sin esto los chunks lazy van a /build/... (404).
    base: command === 'build' ? './' : '',
    plugins: [
        laravel({
            input: ['resources/js/main.tsx'],
            refresh: true,
        }),
        react(),
    ],
    resolve: {
        alias: {
            '@': '/resources/js',
        },
    },
    server: {
        // WAMP sirve PHP en /laravel/gso-laravel/public; Vite solo entrega el JS.
        // host explícito evita public/hot con http://[::1]:5173 (la página no carga).
        host: 'localhost',
        port: 5173,
        strictPort: true,
        hmr: {
            host: 'localhost',
        },
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
}));
