import request from 'supertest';
import { createApp } from '../src/app.ts';
import { createClock } from '../src/clock.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';

export const TODAY = '2026-03-10';

/** A complete application on its own in-memory database, with the date fixed to TODAY. */
export async function createTestApi() {
  const config = loadConfig({});
  const app = createApp({
    config,
    database: openDatabase(':memory:'),
    clock: createClock('Asia/Kuala_Lumpur', () => new Date(`${TODAY}T04:00:00Z`)),
  });

  const signIn = await request(app)
    .post('/api/auth/login')
    .send({ username: config.managerUsername, password: config.managerPassword });
  const authorization = `Bearer ${signIn.body.data.token}`;

  return {
    app,
    list: (query: object = {}) =>
      request(app).get('/api/orders').query(query).set('Authorization', authorization),
    create: (body: object) =>
      request(app).post('/api/orders').set('Authorization', authorization).send(body),
    setStatus: (id: number | string, status: unknown) =>
      request(app).patch(`/api/orders/${id}`).set('Authorization', authorization).send({ status }),
  };
}

export const validOrder = { productName: 'Gear shaft', quantity: 100, dueDate: '2026-03-20' };
