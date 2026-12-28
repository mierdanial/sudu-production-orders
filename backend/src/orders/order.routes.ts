import { Router } from 'express';
import { parse } from '../http/validate.ts';
import { createOrderSchema, listOrdersSchema, orderIdSchema, updateStatusSchema } from './order.schemas.ts';
import type { OrderService } from './order.service.ts';

export function createOrderRoutes(service: OrderService): Router {
  const router = Router();

  router.get('/', (req, res) => {
    res.json(service.list(parse(listOrdersSchema, req.query)));
  });

  router.post('/', (req, res) => {
    const order = service.create(parse(createOrderSchema, req.body));
    res.status(201).json({ data: order });
  });

  router.patch('/:id', (req, res) => {
    const { id } = parse(orderIdSchema, req.params);
    const { status } = parse(updateStatusSchema, req.body);
    res.json({ data: service.changeStatus(id, status) });
  });

  return router;
}
