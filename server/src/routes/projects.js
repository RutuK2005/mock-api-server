import { Router } from 'express';
import { Project } from '../models/Project.js';
import { Endpoint } from '../models/Endpoint.js';
import { RequestLog } from '../models/RequestLog.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { validateBody, validateObjectId } from '../middleware/validate.js';
import { projectCreateSchema, projectUpdateSchema, slugify } from '../validation/schemas.js';

const router = Router();

router.get('/', async (req, res) => {
  const projects = await Project.find().sort({ createdAt: -1 }).lean();
  const counts = await Endpoint.aggregate([{ $group: { _id: '$project', count: { $sum: 1 } } }]);
  const countByProject = new Map(counts.map((c) => [String(c._id), c.count]));

  res.json(projects.map((p) => ({ ...p, endpointCount: countByProject.get(String(p._id)) ?? 0 })));
});

router.post('/', validateBody(projectCreateSchema), async (req, res) => {
  const slug = req.body.slug ?? slugify(req.body.name);
  if (slug.length < 2) {
    throw new HttpError(400, 'Could not build a URL slug from this name. Please provide a slug.');
  }
  if (await Project.exists({ slug })) {
    throw new HttpError(409, `The slug "${slug}" is already taken`);
  }

  const project = await Project.create({ ...req.body, slug });
  res.status(201).json(project);
});

router.get('/:projectId', validateObjectId('projectId'), async (req, res) => {
  const project = await Project.findById(req.params.projectId).lean();
  if (!project) throw notFound('Project');
  res.json(project);
});

router.patch('/:projectId', validateObjectId('projectId'), validateBody(projectUpdateSchema), async (req, res) => {
  const project = await Project.findByIdAndUpdate(req.params.projectId, req.body, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!project) throw notFound('Project');
  res.json(project);
});

router.delete('/:projectId', validateObjectId('projectId'), async (req, res) => {
  const project = await Project.findByIdAndDelete(req.params.projectId);
  if (!project) throw notFound('Project');

  await Promise.all([
    Endpoint.deleteMany({ project: project._id }),
    RequestLog.deleteMany({ project: project._id }),
  ]);
  res.status(204).end();
});

export default router;
