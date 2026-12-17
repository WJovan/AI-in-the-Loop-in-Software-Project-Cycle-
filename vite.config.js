import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createRecommendationHandler } from './server/ai.js';
import { createSessionStore } from './server/sessions.js';
import { createSessionHandler } from './server/sessionHandler.js';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['ANTHROPIC_', 'OPENAI_', 'GEMINI_']);
  const handler = createRecommendationHandler({ env });
  // One in-memory store per server process; dev and preview each create their own.
  const sessions = createSessionHandler({ store: createSessionStore() });
  return { plugins: [react(), {
    name: 'ai-recommendations',
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); },
  }, {
    name: 'shared-sessions',
    configureServer(server) { server.middlewares.use(sessions); },
    configurePreviewServer(server) { server.middlewares.use(sessions); },
  }] };
});
