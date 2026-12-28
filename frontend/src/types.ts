export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type SortField = 'priority' | 'id' | 'productName' | 'quantity' | 'dueDate';

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  priority: { score: number; level: 'High' | 'Medium' | 'Low' } | null;
  nextStatuses: OrderStatus[];
}

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

export interface OrderQuery {
  status: OrderStatus | null;
  search: string;
  sort: SortField;
  direction: 'asc' | 'desc';
  page: number;
}

export interface OrderPage {
  data: Order[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    statusCounts: Record<OrderStatus, number>;
    /** The factory's calendar day, so relative dates agree with the server. */
    today: string;
  };
}
