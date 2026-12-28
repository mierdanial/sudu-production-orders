import type { Clock } from '../clock.ts';
import { conflict, notFound, validationError } from '../http/errors.ts';
import { nextStatusesFor, type Order, type OrderStatus, type OrderView } from './order.ts';
import type { OrderRepository } from './order.repository.ts';
import type { CreateOrderInput, ListOrdersQuery } from './order.schemas.ts';
import { priorityLevel, scorePriority } from './priority.ts';

/** Business rules for production orders. Knows nothing about HTTP routes or SQL. */
export class OrderService {
  constructor(
    private readonly repository: OrderRepository,
    private readonly clock: Clock,
  ) {}

  list(query: ListOrdersQuery) {
    const today = this.clock.today();
    const { orders, total } = this.repository.list(query, today);

    return {
      data: orders.map((order) => toView(order, today)),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        statusCounts: this.repository.countByStatus(),
        today,
      },
    };
  }

  create(input: CreateOrderInput): OrderView {
    const today = this.clock.today();
    // ISO calendar days sort chronologically as text.
    if (input.dueDate < today) {
      throw validationError([{ field: 'dueDate', message: 'Due date cannot be in the past' }]);
    }

    const order = this.repository.insert({ ...input, status: 'Pending', createdAt: this.clock.now() });
    return toView(order, today);
  }

  changeStatus(id: number, status: OrderStatus): OrderView {
    const order = this.repository.findById(id);
    if (!order) throw notFound(`Order ${id} does not exist`);

    // Repeating a request that already succeeded (double click, retry) is harmless.
    if (order.status === status) return toView(order, this.clock.today());

    if (!nextStatusesFor(order.status).includes(status)) {
      throw conflict(`An order that is ${order.status} cannot be moved to ${status}`);
    }

    const updated = this.repository.updateStatus(id, order.status, status, this.clock.now());
    if (!updated) throw conflict('This order was just changed by someone else. Refresh and try again');
    return toView(updated, this.clock.today());
  }
}

function toView(order: Order, today: string): OrderView {
  const score = scorePriority(order.quantity, order.dueDate, today);
  return {
    ...order,
    priority: order.status === 'Completed' ? null : { score, level: priorityLevel(score) },
    nextStatuses: nextStatusesFor(order.status),
  };
}
