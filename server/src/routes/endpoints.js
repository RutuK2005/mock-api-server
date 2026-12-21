import { Router } from 'express';
import { Project } from '../models/Project.js';
import { Endpoint } from '../models/Endpoint.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { patternShape } from '../lib/pathPattern.js';
import { validateBody, validateObjectId } from '../middleware/validate.js';
import { endpointCreateSchema, endpointUpdateSchema } from '../validation/schemas.js';

// Mounted at /api/projects/:projectId/endpoints
export const projectEndpointsRouter = Router({ mergeParams: true });
// Mounted at /api/endpoints
export const endpointsRouter = Router();

async function assertNoConflict(projectId, method, path, ignoreId) {
  const sameMethod = await Endpoint.find({ project: projectId, method }).select('path').lean();
  const shape = patternShape(path);
  const clash = sameMethod.find((e) => String(e._id) !== String(ignoreId) && patternShape(e.path) === shape);
  if (clash) {
    throw new HttpError(409, `${method} ${clash.path} already exists and would match the same requests`);
  }
}

projectEndpointsRouter.get('/', validateObjectId('projectId'), async (req, res) => {
  if (!(await Project.exists({ _id: req.params.projectId }))) throw notFound('Project');
  const endpoints = await Endpoint.find({ project: req.params.projectId }).sort({ path: 1, method: 1 }).lean();
  res.json(endpoints);
});

projectEndpointsRouter.post('/', validateObjectId('projectId'), validateBody(endpointCreateSchema), async (req, res) => {
  const { projectId } = req.params;
  if (!(await Project.exists({ _id: projectId }))) throw notFound('Project');

  await assertNoConflict(projectId, req.body.method, req.body.path);
  const endpoint = await Endpoint.create({ ...req.body, project: projectId });
  res.status(201).json(endpoint);
});

endpointsRouter.get('/:endpointId', validateObjectId('endpointId'), async (req, res) => {
  const endpoint = await Endpoint.findById(req.params.endpointId).lean();
  if (!endpoint) throw notFound('Endpoint');
  res.json(endpoint);
});

endpointsRouter.patch('/:endpointId', validateObjectId('endpointId'), validateBody(endpointUpdateSchema), async (req, res) => {
  const endpoint = await Endpoint.findById(req.params.endpointId);
  if (!endpoint) throw notFound('Endpoint');

  const method = req.body.method ?? endpoint.method;
  const path = req.body.path ?? endpoint.path;
  if (method !== endpoint.method || path !== endpoint.path) {
    await assertNoConflict(endpoint.project, method, path, endpoint._id);
  }

  endpoint.set(req.body);
  await endpoint.save();
  res.json(endpoint);
});

endpointsRouter.delete('/:endpointId', validateObjectId('endpointId'), async (req, res) => {
  const endpoint = await Endpoint.findByIdAndDelete(req.params.endpointId);
  if (!endpoint) throw notFound('Endpoint');
  res.status(204).end();
});
