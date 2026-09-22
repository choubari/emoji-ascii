import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  // Vite honours a pre-set NODE_ENV, so a shell or CI runner that exports
  // `development` silently ships development React — twice the bytes and much
  // slower. A production build is always a production build.
  if (command === 'build') process.env.NODE_ENV = 'production';

  return {
    plugins: [react()],
    build: { target: 'es2022' },
  };
});
