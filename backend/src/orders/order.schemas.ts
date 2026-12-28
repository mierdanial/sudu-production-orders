import { z } from 'zod';
import { ORDER_STATUSES } from './order.ts';

const MAX_QUANTITY = 1_000_000;

const statusSchema = z.enum(ORDER_STATUSES, {
  error: `Status must be one of: ${ORDER_STATUSES.join(', ')}`,
});

export const createOrderSchema = z.object({
  productName: z
    .string({ error: 'Product name is required' })
    .trim()
    .min(1, 'Product name is required')
    .max(120, 'Product name must be 120 characters or fewer'),
  quantity: z
    .number({ error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than zero')
    .max(MAX_QUANTITY, `Quantity must be ${MAX_QUANTITY.toLocaleString('en')} or fewer`),
  // Also rejects impossible days such as 2026-02-30.
  dueDate: z.iso.date({ error: 'Due date must be a real date in YYYY-MM-DD format' }),
});

export const updateStatusSchema = z.object({ status: statusSchema });

export const orderIdSchema = z.object({
  id: z.coerce.number({ error: 'Order ID must be a number' }).int().positive('Order ID must be positive'),
});

export const SORT_FIELDS = ['priority', 'id', 'productName', 'quantity', 'dueDate'] as const;

export const listOrdersSchema = z.object({
  status: statusSchema.optional(),
  search: z.string().trim().max(120).optional(),
  sort: z.enum(SORT_FIELDS, { error: `Sort must be one of: ${SORT_FIELDS.join(', ')}` }).default('priority'),
  direction: z.enum(['asc', 'desc'], { error: 'Direction must be asc or desc' }).default('desc'),
  page: z.coerce.number({ error: 'Page must be a number' }).int().min(1, 'Page starts at 1').default(1),
  pageSize: z.coerce
    .number({ error: 'Page size must be a number' })
    .int()
    .min(1, 'Page size must be at least 1')
    .max(100, 'Page size must be 100 or fewer')
    .default(20),
});

export type CreateOrderInput = z.output<typeof createOrderSchema>;
export type ListOrdersQuery = z.output<typeof listOrdersSchema>;
