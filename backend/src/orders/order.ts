import type { Priority } from './priority.ts';

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** The only place that decides how an order may move through production. */
const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  Pending: ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  Completed: [],
};

export const nextStatusesFor = (status: OrderStatus) => NEXT_STATUSES[status];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

/** What the API returns: the stored order plus values derived from business rules. */
export interface OrderView extends Order {
  /** Null once completed: finished work no longer competes for attention. */
  priority: Priority | null;
  /** Lets clients offer valid actions without copying the workflow rules. */
  nextStatuses: readonly OrderStatus[];
}
