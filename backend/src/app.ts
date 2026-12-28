import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { createAuthRoutes, requireAuth } from './auth/auth.routes.ts';
import { AuthService } from './auth/auth.service.ts';
import type { Clock } from './clock.ts';
import type { AppConfig } from './config.ts';
import type { SqliteDatabase } from './db/database.ts';
import { errorHandler, unknownRoute } from './http/error-handler.ts';
import { OrderRepository } from './orders/order.repository.ts';
import { createOrderRoutes } from './orders/order.routes.ts';
import { OrderService } from './orders/order.service.ts';

const FRONTEND_BUILD = path.resolve(import.meta.dirname, '../../frontend/dist');

interface Dependencies {
  config: AppConfig;
  database: SqliteDatabase;
  clock: Clock;
}

/** Wires the application together without opening a port, so tests can drive it directly. */
export function createApp({ config, database, clock }: Dependencies): Express {
  const auth = new AuthService(config);
  const orders = new OrderService(new OrderRepository(database), clock);

  const app = express();
  // The app is served over plain HTTP locally, so do not tell browsers to upgrade to HTTPS.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', createAuthRoutes(auth));
  app.use('/api/orders', requireAuth(auth), createOrderRoutes(orders));
  app.use('/api', unknownRoute);

  // After `npm run build` one process serves both the dashboard and the API.
  if (fs.existsSync(FRONTEND_BUILD)) app.use(express.static(FRONTEND_BUILD));

  app.use(errorHandler);
  return app;
}
