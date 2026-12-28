import type { NewOrder, Order, OrderPage, OrderQuery, OrderStatus } from '../types.ts';
import { request } from './client.ts';

export function fetchOrders({ status, search, sort, direction, page }: OrderQuery): Promise<OrderPage> {
  const params = new URLSearchParams({ sort, direction, page: String(page) });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return request<OrderPage>(`/orders?${params}`);
}

export async function createOrder(order: NewOrder): Promise<Order> {
  return (await request<{ data: Order }>('/orders', { method: 'POST', body: order })).data;
}

export async function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  return (await request<{ data: Order }>(`/orders/${id}`, { method: 'PATCH', body: { status } })).data;
}
