import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestApi, TODAY, validOrder } from './helpers.ts';

let api: Awaited<ReturnType<typeof createTestApi>>;
beforeEach(async () => {
  api = await createTestApi();
});

describe('POST /api/orders', () => {
  it('creates a pending order and returns it', async () => {
    const response = await api.create(validOrder);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ id: 1, ...validOrder, status: 'Pending' });
    expect((await api.list()).body.data).toEqual([response.body.data]);
  });

  it('trims the product name and ignores a status sent by the client', async () => {
    const response = await api.create({ ...validOrder, productName: '  Gear  ', status: 'Completed' });

    expect(response.body.data).toMatchObject({ productName: 'Gear', status: 'Pending' });
  });

  it('accepts an order due today', async () => {
    expect((await api.create({ ...validOrder, dueDate: TODAY })).status).toBe(201);
  });

  it.each([
    ['productName', '   ', 'Product name is required'],
    ['productName', undefined, 'Product name is required'],
    ['productName', 'x'.repeat(121), 'Product name must be 120 characters or fewer'],
    ['quantity', 0, 'Quantity must be greater than zero'],
    ['quantity', -5, 'Quantity must be greater than zero'],
    ['quantity', 1.5, 'Quantity must be a whole number'],
    ['quantity', '10', 'Quantity must be a number'],
    ['quantity', 1_000_001, 'Quantity must be 1,000,000 or fewer'],
    ['dueDate', 'tomorrow', 'Due date must be a real date in YYYY-MM-DD format'],
    ['dueDate', '2026-04-31', 'Due date must be a real date in YYYY-MM-DD format'],
    ['dueDate', '2026-03-09', 'Due date cannot be in the past'],
  ])('rejects %s = %j', async (field, value, message) => {
    const response = await api.create({ ...validOrder, [field]: value });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field, message }],
    });
    expect((await api.list()).body.meta.total).toBe(0);
  });

  it('reports every invalid field at once', async () => {
    const response = await api.create({});

    expect(response.body.error.details.map((detail: { field: string }) => detail.field)).toEqual([
      'productName',
      'quantity',
      'dueDate',
    ]);
  });
});

describe('PATCH /api/orders/:id', () => {
  beforeEach(async () => {
    await api.create(validOrder);
  });

  it('moves an order back and forth between Pending and In Progress', async () => {
    expect((await api.setStatus(1, 'In Progress')).body.data.status).toBe('In Progress');
    expect((await api.setStatus(1, 'Pending')).body.data.status).toBe('Pending');
  });

  it('completes an order, which then has no priority and no further moves', async () => {
    await api.setStatus(1, 'In Progress');
    const response = await api.setStatus(1, 'Completed');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: 'Completed', priority: null, nextStatuses: [] });
  });

  it('rejects a move the workflow does not allow and leaves the order unchanged', async () => {
    const response = await api.setStatus(1, 'Completed');

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe('An order that is Pending cannot be moved to Completed');
    expect((await api.list()).body.data[0].status).toBe('Pending');
  });

  it('treats a repeated request as a success', async () => {
    await api.setStatus(1, 'In Progress');
    expect((await api.setStatus(1, 'In Progress')).status).toBe(200);
  });

  it('returns 400 for an unknown status or a malformed id, and 404 for a missing order', async () => {
    expect((await api.setStatus(1, 'Cancelled')).status).toBe(400);
    expect((await api.setStatus('abc', 'Pending')).status).toBe(400);
    expect((await api.setStatus(999, 'In Progress')).status).toBe(404);
  });
});

describe('GET /api/orders', () => {
  beforeEach(async () => {
    await api.create({ productName: 'Bracket 100%', quantity: 50, dueDate: '2026-04-20' });
    await api.create({ productName: 'Gear shaft', quantity: 5_000, dueDate: '2026-03-11' });
    await api.create({ productName: 'Bracket M8', quantity: 200, dueDate: '2026-03-25' });
  });

  const idsFrom = async (query: object) =>
    (await api.list(query)).body.data.map((order: { id: number }) => order.id);

  it('puts the highest priority first by default', async () => {
    const { data } = (await api.list()).body;
    const scores = data.map((order: { priority: { score: number } }) => order.priority.score);

    expect(data[0].id).toBe(2);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('keeps completed orders after open ones when sorting by priority', async () => {
    await api.setStatus(2, 'In Progress');
    await api.setStatus(2, 'Completed');

    expect(await idsFrom({ direction: 'desc' })).toEqual([3, 1, 2]);
    expect(await idsFrom({ direction: 'asc' })).toEqual([1, 3, 2]);
  });

  it('sorts by a chosen column', async () => {
    expect(await idsFrom({ sort: 'quantity', direction: 'asc' })).toEqual([1, 3, 2]);
    expect(await idsFrom({ sort: 'dueDate', direction: 'asc' })).toEqual([2, 3, 1]);
  });

  it('pages through results and reports totals', async () => {
    const { data, meta } = (await api.list({ sort: 'id', direction: 'asc', page: 2, pageSize: 2 })).body;

    expect(data.map((order: { id: number }) => order.id)).toEqual([3]);
    expect(meta).toMatchObject({ page: 2, total: 3, totalPages: 2, today: TODAY });
  });

  it('filters by status while still counting every status', async () => {
    await api.setStatus(1, 'In Progress');
    const { data, meta } = (await api.list({ status: 'In Progress' })).body;

    expect(data).toHaveLength(1);
    expect(meta.total).toBe(1);
    expect(meta.statusCounts).toEqual({ Pending: 2, 'In Progress': 1, Completed: 0 });
  });

  it('searches by product name or order number, treating wildcards literally', async () => {
    expect(await idsFrom({ search: 'bracket', sort: 'id', direction: 'asc' })).toEqual([1, 3]);
    expect(await idsFrom({ search: 'PO-00002' })).toEqual([2]);
    expect(await idsFrom({ search: '%' })).toEqual([1]);
  });

  it('rejects unsupported query values', async () => {
    expect((await api.list({ sort: 'id; DROP TABLE orders' })).status).toBe(400);
    expect((await api.list({ pageSize: 1000 })).status).toBe(400);
    expect((await api.list({ page: 0 })).status).toBe(400);
  });
});

describe('access and protocol errors', () => {
  it('requires a valid token for every order endpoint', async () => {
    expect((await request(api.app).get('/api/orders')).status).toBe(401);
    expect((await request(api.app).post('/api/orders').send(validOrder)).status).toBe(401);
    expect((await request(api.app).patch('/api/orders/1').send({ status: 'Pending' })).status).toBe(401);

    const forged = await request(api.app).get('/api/orders').set('Authorization', 'Bearer not-a-token');
    expect(forged.status).toBe(401);
  });

  it('rejects wrong credentials, then blocks repeated guesses', async () => {
    const guess = () =>
      request(api.app).post('/api/auth/login').send({ username: 'manager', password: 'wrong' });

    expect((await guess()).body.error.message).toBe('Username or password is incorrect');
    for (let attempt = 2; attempt <= 10; attempt++) await guess();
    expect((await guess()).status).toBe(429);
  });

  it('returns JSON errors for malformed JSON and unknown endpoints', async () => {
    const malformed = await request(api.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{oops');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');

    const unknown = await request(api.app).get('/api/nothing');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');
  });
});
