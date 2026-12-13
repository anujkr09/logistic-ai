import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

assistantRouter.post('/chat', (_req, res) => {
  res.status(503).json({ message: 'The AI assistant is unavailable until its data handling and provider are configured.' });
});
