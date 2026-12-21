import { Router } from 'express';
import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { RequestLog } from '../models/RequestLog.js';
import { notFound } from '../lib/httpError.js';
import { validateObjectId } from '../middleware/validate.js';
import { logQuerySchema } from '../validation/schemas.js';

// Mounted at /api/projects/:projectId
const router = Router({ mergeParams: true });

router.get('/logs', validateObjectId('projectId'), async (req, res) => {
  const { limit, outcome } = logQuerySchema.parse(req.query);
  if (!(await Project.exists({ _id: req.params.projectId }))) throw notFound('Project');

  const filter = { project: req.params.projectId, ...(outcome && { outcome }) };
  const logs = await RequestLog.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  res.json(logs);
});

router.delete('/logs', validateObjectId('projectId'), async (req, res) => {
  const { deletedCount } = await RequestLog.deleteMany({ project: req.params.projectId });
  res.json({ deleted: deletedCount });
});

// Summary for the dashboard: totals per outcome and latency over the last 24 hours.
router.get('/stats', validateObjectId('projectId'), async (req, res) => {
  if (!(await Project.exists({ _id: req.params.projectId }))) throw notFound('Project');

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [summary] = await RequestLog.aggregate([
    { $match: { project: new mongoose.Types.ObjectId(req.params.projectId), createdAt: { $gte: since } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        matched: { $sum: { $cond: [{ $eq: ['$outcome', 'matched'] }, 1, 0] } },
        injectedFailures: { $sum: { $cond: [{ $eq: ['$outcome', 'injected-failure'] }, 1, 0] } },
        notFound: { $sum: { $cond: [{ $eq: ['$outcome', 'not-found'] }, 1, 0] } },
        avgDurationMs: { $avg: '$durationMs' },
      },
    },
  ]);

  res.json({
    total: summary?.total ?? 0,
    matched: summary?.matched ?? 0,
    injectedFailures: summary?.injectedFailures ?? 0,
    notFound: summary?.notFound ?? 0,
    avgDurationMs: Math.round(summary?.avgDurationMs ?? 0),
  });
});

export default router;
