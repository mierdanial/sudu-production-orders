import { describe, expect, it } from 'vitest';
import { createClock } from '../src/clock.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import { OrderRepository } from '../src/orders/order.repository.ts';
import { priorityLevel, scorePriority } from '../src/orders/priority.ts';

describe('scorePriority', () => {
  const today = '2026-03-10';

  it('rises as the due date approaches', () => {
    const scores = ['2026-04-30', '2026-03-30', '2026-03-15', today].map((due) =>
      scorePriority(500, due, today),
    );
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    expect(new Set(scores).size).toBe(scores.length);
  });

  it('rises with quantity', () => {
    expect(scorePriority(5_000, '2026-03-20', today)).toBeGreaterThan(scorePriority(50, '2026-03-20', today));
  });

  it('ranks any overdue order at or above the most pressing order that is not late', () => {
    const smallOverdue = scorePriority(1, '2026-03-09', today);
    const hugeDueToday = scorePriority(1_000_000, today, today);
    expect(smallOverdue).toBeGreaterThanOrEqual(hugeDueToday);
  });

  it('stays between 0 and 100 at the extremes', () => {
    expect(scorePriority(1, '2030-01-01', today)).toBe(0);
    expect(scorePriority(1_000_000, '2020-01-01', today)).toBe(100);
  });

  it('maps scores to levels', () => {
    expect([100, 70, 69, 40, 39, 0].map(priorityLevel)).toEqual([
      'High', 'High', 'Medium', 'Medium', 'Low', 'Low',
    ]);
  });
});

describe('createClock', () => {
  it("uses the factory's calendar day, which can be ahead of UTC", () => {
    const lateEveningUtc = () => new Date('2026-03-10T17:00:00Z');

    expect(createClock('Asia/Kuala_Lumpur', lateEveningUtc).today()).toBe('2026-03-11');
    expect(createClock('UTC', lateEveningUtc).today()).toBe('2026-03-10');
  });
});

describe('OrderRepository.updateStatus', () => {
  it('does nothing when the order is no longer in the expected status', () => {
    const repository = new OrderRepository(openDatabase(':memory:'));
    const createdAt = '2026-03-10T00:00:00.000Z';
    const { id } = repository.insert({
      productName: 'Gear', quantity: 1, status: 'In Progress', dueDate: '2026-03-20', createdAt,
    });

    expect(repository.updateStatus(id, 'Pending', 'In Progress', createdAt)).toBeUndefined();
    expect(repository.findById(id)?.status).toBe('In Progress');
  });
});

describe('loadConfig', () => {
  it('refuses to start in production with missing or default secrets', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow('MANAGER_PASSWORD must be set');
    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        MANAGER_PASSWORD: 'private',
        JWT_SECRET: 'dev-only-secret-change-me-before-deploying',
      }),
    ).toThrow('JWT_SECRET must be set');
  });
});
