import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import projectsRouter from './routes/projects.js';
import logsRouter from './routes/logs.js';
import { projectEndpointsRouter, endpointsRouter } from './routes/endpoints.js';
import { createMockRouter } from './routes/mock.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp({ clientOrigin = 'http://localhost:5173', mockOptions, rateLimitPerMinute = 300 } = {}) {
  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));

  // Separate budgets, so heavy traffic to mock endpoints cannot lock out the dashboard.
  const makeLimiter = () =>
    rateLimit({
      windowMs: 60 * 1000,
      limit: rateLimitPerMinute,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests, please slow down' },
    });

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  // The dashboard API is only for the frontend.
  const api = express.Router();
  api.use(cors({ origin: clientOrigin }));
  api.use(makeLimiter());
  api.use('/projects', projectsRouter);
  api.use('/projects/:projectId/endpoints', projectEndpointsRouter);
  api.use('/projects/:projectId', logsRouter);
  api.use('/endpoints', endpointsRouter);
  app.use('/api', api);

  // Mock endpoints are meant to be called from any app under test, so CORS is open.
  app.use('/m/:slug', cors(), makeLimiter(), createMockRouter(mockOptions));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
