import { Router } from 'express';
import { Project } from '../models/Project.js';
import { Endpoint } from '../models/Endpoint.js';
import { RequestLog } from '../models/RequestLog.js';
import { findBestMatch, normalizePath } from '../lib/pathPattern.js';
import { renderTemplate } from '../lib/template.js';
import { shouldFail, sleep } from '../lib/chaos.js';

// Mounted at /m/:slug. Everything after the slug is the mock path,
// e.g. GET /m/shop/orders/42 is matched against the "shop" project's endpoints.
export function createMockRouter({ random = Math.random, wait = sleep } = {}) {
  const router = Router({ mergeParams: true });

  router.all('/{*rest}', async (req, res) => {
    const startedAt = Date.now();
    const project = await Project.findOne({ slug: req.params.slug }).select('_id').lean();
    if (!project) {
      return res.status(404).json({ error: `No mock project named "${req.params.slug}"` });
    }

    const method = req.method.toUpperCase();
    const path = normalizePath(req.path);
    const query = { ...req.query };

    const record = (status, outcome, extra = {}) => {
      RequestLog.create({
        project: project._id,
        method,
        path,
        query,
        requestBody: req.body ?? null,
        status,
        outcome,
        durationMs: Date.now() - startedAt,
        ...extra,
      }).catch((err) => console.error('Failed to save request log:', err.message));
    };

    // HEAD is answered by the matching GET endpoint, like a normal HTTP server.
    const lookupMethod = method === 'HEAD' ? 'GET' : method;
    const endpoints = await Endpoint.find({ project: project._id, method: lookupMethod }).lean();
    const match = findBestMatch(endpoints, path);

    if (!match) {
      record(404, 'not-found');
      return res.status(404).json({ error: `No mock endpoint matches ${method} ${path}` });
    }

    const { endpoint, params } = match;
    res.set('X-Mock-Endpoint', `${endpoint.method} ${endpoint.path}`);

    if (!endpoint.enabled) {
      record(503, 'disabled', { endpoint: endpoint._id });
      return res.status(503).json({ error: `${endpoint.method} ${endpoint.path} is disabled` });
    }

    if (endpoint.delayMs > 0) await wait(endpoint.delayMs);

    if (shouldFail(endpoint.failureRate, random)) {
      record(endpoint.failureStatus, 'injected-failure', { endpoint: endpoint._id, delayMs: endpoint.delayMs });
      return res
        .status(endpoint.failureStatus)
        .set('X-Mock-Injected-Failure', 'true')
        .json({ error: 'Injected failure', endpoint: `${endpoint.method} ${endpoint.path}` });
    }

    record(endpoint.status, 'matched', { endpoint: endpoint._id, delayMs: endpoint.delayMs });
    if (endpoint.status === 204 || endpoint.status === 304 || endpoint.body === null) {
      return res.status(endpoint.status).end();
    }
    return res.status(endpoint.status).json(renderTemplate(endpoint.body, { params, query }));
  });

  return router;
}
