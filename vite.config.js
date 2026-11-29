import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base を './' にすると、GitHub Pages の /tsumiki-otoshi/ 配下でもそのまま動く
export default defineConfig({
  plugins: [react()],
  base: './',
});
