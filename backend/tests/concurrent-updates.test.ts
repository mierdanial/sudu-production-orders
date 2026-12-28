import { describe, expect, it, vi } from 'vitest';
import { createClock } from '../src/clock.ts';
import { openDatabase } from '../src/db/database.ts';
import { OrderRepository } from '../src/orders/order.repository.ts';
import { OrderService } from '../src/orders/order.service.ts';
import { createTestApi, validOrder } from './helpers.ts';

describe('two managers updating the same order', () => {
  it('accepts one update and rejects the other when both are sent together', async () => {
    const api = await createTestApi();
    await api.create(validOrder);
    await api.setStatus(1, 'In Progress');

    // Both moves are valid from In Progress, but only one can win.
    const responses = await Promise.all([api.setStatus(1, 'Completed'), api.setStatus(1, 'Pending')]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const accepted = responses.find((response) => response.status === 200)!;
    expect((await api.list()).body.data[0].status).toBe(accepted.body.data.status);
  });

  it('does not overwrite a change made between checking the order and saving it', () => {
    const repository = new OrderRepository(openDatabase(':memory:'));
    const clock = createClock('Asia/Kuala_Lumpur', () => new Date('2026-03-10T04:00:00Z'));
    const service = new OrderService(repository, clock);
    const { id } = repository.insert({ ...validOrder, status: 'In Progress', createdAt: clock.now() });

    // This gap only exists when several API processes share a database, so recreate it here:
    // manager A completes the order just after manager B's request has read it as In Progress.
    const findById = repository.findById.bind(repository);
    vi.spyOn(repository, 'findById').mockImplementationOnce((orderId) => {
      const seenByManagerB = findById(orderId);
      repository.updateStatus(orderId, 'In Progress', 'Completed', clock.now());
      return seenByManagerB;
    });

    expect(() => service.changeStatus(id, 'Pending')).toThrow('just changed by someone else');
    expect(repository.findById(id)?.status).toBe('Completed');
  });
});
