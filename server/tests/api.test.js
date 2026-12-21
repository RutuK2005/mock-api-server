import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { RequestLog } from '../src/models/RequestLog.js';

let mongo;
let roll = 0.99;
const app = createApp({ mockOptions: { random: () => roll, wait: async () => {} } });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  roll = 0.99;
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
});

const waitForLogs = async (count) => {
  for (let i = 0; i < 50; i += 1) {
    if ((await RequestLog.countDocuments()) >= count) return;
    await new Promise((r) => setTimeout(r, 20));
  }
};

async function createProject(name = 'Shop App') {
  const res = await request(app).post('/api/projects').send({ name });
  expect(res.status).toBe(201);
  return res.body;
}

async function createEndpoint(projectId, data) {
  return request(app).post(`/api/projects/${projectId}/endpoints`).send(data);
}

describe('projects API', () => {
  it('creates a project with a slug derived from the name', async () => {
    const project = await createProject('My Shop App!');
    expect(project.slug).toBe('my-shop-app');
  });

  it('rejects duplicate slugs with 409', async () => {
    await createProject('Shop');
    const res = await request(app).post('/api/projects').send({ name: 'Shop' });
    expect(res.status).toBe(409);
  });

  it('returns field-level validation errors', async () => {
    const res = await request(app).post('/api/projects').send({ name: '', extra: true });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    expect((await request(app).get('/api/projects/not-an-id')).status).toBe(400);
    expect((await request(app).get(`/api/projects/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });

  it('deletes a project together with its endpoints and logs', async () => {
    const project = await createProject();
    await createEndpoint(project._id, { method: 'GET', path: '/ping' });
    await request(app).get('/m/shop-app/ping');
    await waitForLogs(1);

    expect((await request(app).delete(`/api/projects/${project._id}`)).status).toBe(204);
    expect(await RequestLog.countDocuments()).toBe(0);
    expect((await request(app).get('/m/shop-app/ping')).status).toBe(404);
  });
});

describe('endpoints API', () => {
  it('normalises the path and applies defaults', async () => {
    const project = await createProject();
    const res = await createEndpoint(project._id, { method: 'GET', path: '/orders/' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ path: '/orders', status: 200, delayMs: 0, failureRate: 0 });
  });

  it('rejects an invalid path and an out-of-range failure rate', async () => {
    const project = await createProject();
    const res = await createEndpoint(project._id, { method: 'GET', path: 'orders', failureRate: 150 });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field).sort()).toEqual(['failureRate', 'path']);
  });

  it('rejects a route that would shadow an existing one', async () => {
    const project = await createProject();
    await createEndpoint(project._id, { method: 'GET', path: '/orders/:id' });
    const res = await createEndpoint(project._id, { method: 'GET', path: '/orders/:orderId' });
    expect(res.status).toBe(409);
    expect((await createEndpoint(project._id, { method: 'DELETE', path: '/orders/:orderId' })).status).toBe(201);
  });

  it('updates an endpoint', async () => {
    const project = await createProject();
    const { body: endpoint } = await createEndpoint(project._id, { method: 'GET', path: '/a' });
    const res = await request(app).patch(`/api/endpoints/${endpoint._id}`).send({ status: 201, body: { ok: true } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 201, body: { ok: true } });
  });
});

describe('mock engine', () => {
  it('serves the configured response with path and query templating', async () => {
    const project = await createProject();
    await createEndpoint(project._id, {
      method: 'GET',
      path: '/orders/:id',
      status: 200,
      body: { id: '{{params.id}}', sort: '{{query.sort}}' },
    });

    const res = await request(app).get('/m/shop-app/orders/42?sort=desc');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: '42', sort: 'desc' });
    expect(res.headers['x-mock-endpoint']).toBe('GET /orders/:id');
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });

  it('returns 404 for an unknown project or path, and logs the miss', async () => {
    await createProject();
    expect((await request(app).get('/m/nope/anything')).status).toBe(404);

    const res = await request(app).post('/m/shop-app/missing');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('No mock endpoint matches POST /missing');
    await waitForLogs(1);
    expect((await RequestLog.findOne().lean()).outcome).toBe('not-found');
  });

  it('injects failures according to the failure rate', async () => {
    const project = await createProject();
    await createEndpoint(project._id, { method: 'GET', path: '/flaky', failureRate: 30, failureStatus: 503 });

    roll = 0.1;
    const failed = await request(app).get('/m/shop-app/flaky');
    expect(failed.status).toBe(503);
    expect(failed.headers['x-mock-injected-failure']).toBe('true');

    roll = 0.5;
    expect((await request(app).get('/m/shop-app/flaky')).status).toBe(200);
  });

  it('returns 503 for a disabled endpoint', async () => {
    const project = await createProject();
    await createEndpoint(project._id, { method: 'GET', path: '/off', enabled: false });
    expect((await request(app).get('/m/shop-app/off')).status).toBe(503);
  });

  it('answers HEAD from the GET endpoint and 204 without a body', async () => {
    const project = await createProject();
    await createEndpoint(project._id, { method: 'GET', path: '/ping', body: { ok: true } });
    await createEndpoint(project._id, { method: 'DELETE', path: '/items/:id', status: 204 });

    expect((await request(app).head('/m/shop-app/ping')).status).toBe(200);
    const deleted = await request(app).delete('/m/shop-app/items/3');
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');
  });

  it('records logs and summarises them in stats', async () => {
    const project = await createProject();
    await createEndpoint(project._id, { method: 'GET', path: '/ok' });
    await createEndpoint(project._id, { method: 'GET', path: '/bad', failureRate: 100 });

    await request(app).get('/m/shop-app/ok');
    await request(app).get('/m/shop-app/bad');
    await request(app).get('/m/shop-app/none');
    await waitForLogs(3);

    const logs = await request(app).get(`/api/projects/${project._id}/logs?outcome=injected-failure`);
    expect(logs.body).toHaveLength(1);

    const stats = await request(app).get(`/api/projects/${project._id}/stats`);
    expect(stats.body).toMatchObject({ total: 3, matched: 1, injectedFailures: 1, notFound: 1 });
  });
});
