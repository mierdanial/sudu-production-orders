import type { SqliteDatabase } from '../db/database.ts';
import type { Order, OrderStatus } from './order.ts';
import type { ListOrdersQuery } from './order.schemas.ts';
import { scorePriority } from './priority.ts';

export type NewOrder = Omit<Order, 'id' | 'updatedAt'>;
export type StatusCounts = Record<OrderStatus, number>;

const COLUMNS = `
  id, product_name AS productName, quantity, status,
  due_date AS dueDate, created_at AS createdAt, updated_at AS updatedAt`;

/** Whitelist from API sort fields to SQL. User input never reaches the query text. */
const SORT_EXPRESSIONS: Record<ListOrdersQuery['sort'], string> = {
  id: 'id',
  productName: 'product_name COLLATE NOCASE',
  quantity: 'quantity',
  dueDate: 'due_date',
  priority: 'priority_score(quantity, due_date, @today)',
};

/** All SQL for orders. Replacing SQLite means replacing this class. */
export class OrderRepository {
  constructor(private readonly database: SqliteDatabase) {
    // Exposes the domain rule to SQL, so sorting and display can never disagree.
    database.function('priority_score', { deterministic: true }, (quantity, dueDate, today) =>
      scorePriority(quantity as number, dueDate as string, today as string),
    );
  }

  list(query: ListOrdersQuery, today: string): { orders: Order[]; total: number } {
    const { where, params } = buildFilter(query);
    const total = this.database
      .prepare<unknown[], number>(`SELECT COUNT(*) FROM orders ${where}`)
      .pluck()
      .get(params) as number;

    // Completed orders have no priority, so they always follow open ones in that sort.
    const openFirst = query.sort === 'priority' ? "status = 'Completed'," : '';
    const orders = this.database
      .prepare<unknown[], Order>(
        `SELECT ${COLUMNS} FROM orders ${where}
         ORDER BY ${openFirst} ${SORT_EXPRESSIONS[query.sort]} ${query.direction}, id DESC
         LIMIT @limit OFFSET @offset`,
      )
      .all({
        ...params,
        ...(query.sort === 'priority' && { today }),
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      });

    return { orders, total };
  }

  countByStatus(): StatusCounts {
    const counts: StatusCounts = { Pending: 0, 'In Progress': 0, Completed: 0 };
    const rows = this.database
      .prepare<[], { status: OrderStatus; count: number }>(
        'SELECT status, COUNT(*) AS count FROM orders GROUP BY status',
      )
      .all();
    for (const { status, count } of rows) counts[status] = count;
    return counts;
  }

  findById(id: number): Order | undefined {
    return this.database.prepare<[number], Order>(`SELECT ${COLUMNS} FROM orders WHERE id = ?`).get(id);
  }

  insert(order: NewOrder): Order {
    return this.database
      .prepare<[NewOrder], Order>(
        `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
         VALUES (@productName, @quantity, @status, @dueDate, @createdAt, @createdAt)
         RETURNING ${COLUMNS}`,
      )
      .get(order) as Order;
  }

  /**
   * Moves an order only if it is still in the expected status, so two managers acting at once
   * cannot overwrite each other. Returns undefined when someone else got there first.
   */
  updateStatus(id: number, from: OrderStatus, to: OrderStatus, updatedAt: string): Order | undefined {
    return this.database
      .prepare<[object], Order>(
        `UPDATE orders SET status = @to, updated_at = @updatedAt
         WHERE id = @id AND status = @from
         RETURNING ${COLUMNS}`,
      )
      .get({ id, from, to, updatedAt });
  }
}

function buildFilter({ status, search }: ListOrdersQuery) {
  const conditions: string[] = [];
  const params: Record<string, unknown> = {};

  if (status) {
    conditions.push('status = @status');
    params.status = status;
  }
  if (search) {
    conditions.push(`(product_name LIKE @pattern ESCAPE '\\' OR id = @searchId)`);
    params.pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    params.searchId = parseOrderNumber(search);
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

/** Accepts "42" or the displayed form "PO-00042". */
function parseOrderNumber(search: string): number | null {
  const match = /^(?:PO-?)?(\d{1,9})$/i.exec(search);
  return match ? Number(match[1]) : null;
}
