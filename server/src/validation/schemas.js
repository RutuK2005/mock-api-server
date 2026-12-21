import { z } from 'zod';
import { HTTP_METHODS } from '../models/Endpoint.js';
import { normalizePath, validatePattern } from '../lib/pathPattern.js';

const MAX_BODY_BYTES = 50 * 1024;

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters')
  .max(40, 'Slug must be at most 40 characters')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug can only contain lowercase letters, numbers and single hyphens');

export const projectCreateSchema = z.strictObject({
  name: z.string().trim().min(1, 'Name is required').max(60),
  slug: slug.optional(),
  description: z.string().trim().max(280).optional(),
});

export const projectUpdateSchema = z
  .strictObject({
    name: z.string().trim().min(1, 'Name is required').max(60).optional(),
    description: z.string().trim().max(280).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

const endpointPath = z
  .string()
  .trim()
  .transform(normalizePath)
  .superRefine((path, ctx) => {
    const problem = validatePattern(path);
    if (problem) ctx.addIssue({ code: 'custom', message: problem });
  });

const responseBody = z.unknown().superRefine((body, ctx) => {
  const size = Buffer.byteLength(JSON.stringify(body ?? null));
  if (size > MAX_BODY_BYTES) {
    ctx.addIssue({ code: 'custom', message: `Response body must be under ${MAX_BODY_BYTES / 1024} KB` });
  }
});

const endpointFields = {
  method: z.enum(HTTP_METHODS),
  path: endpointPath,
  description: z.string().trim().max(280),
  status: z.number().int().min(100).max(599),
  body: responseBody,
  delayMs: z.number().int().min(0).max(10000),
  failureRate: z.number().min(0).max(100),
  failureStatus: z.number().int().min(400).max(599),
  enabled: z.boolean(),
};

export const endpointCreateSchema = z.strictObject({
  ...endpointFields,
  description: endpointFields.description.optional(),
  status: endpointFields.status.optional(),
  body: endpointFields.body.optional(),
  delayMs: endpointFields.delayMs.optional(),
  failureRate: endpointFields.failureRate.optional(),
  failureStatus: endpointFields.failureStatus.optional(),
  enabled: endpointFields.enabled.optional(),
});

export const endpointUpdateSchema = z
  .strictObject(endpointFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const logQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  outcome: z.enum(['matched', 'injected-failure', 'not-found', 'disabled']).optional(),
});

export function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}
