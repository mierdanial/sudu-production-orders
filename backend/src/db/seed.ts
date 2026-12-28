import { parseArgs } from 'node:util';
import { addDays, createClock } from '../clock.ts';
import { loadConfig, loadEnvFile } from '../config.ts';
import type { OrderStatus } from '../orders/order.ts';
import { OrderRepository } from '../orders/order.repository.ts';
import { openDatabase } from './database.ts';

// Due dates are relative to today, so the demo always has overdue, urgent and distant orders.
const SAMPLE_ORDERS: [productName: string, quantity: number, status: OrderStatus, dueInDays: number][] = [
  ['Hydraulic cylinder HC-80', 240, 'In Progress', -2],
  ['Bearing housing BH-204', 1_800, 'Pending', 1],
  ['Conveyor roller 50 mm', 5_000, 'In Progress', 3],
  ['Stainless bracket M8', 12_000, 'Pending', 5],
  ['Gear shaft GS-12', 350, 'Pending', 7],
  ['Control panel enclosure', 60, 'In Progress', 9],
  ['Aluminium heat sink 120 mm', 2_400, 'Pending', 12],
  ['PVC cable gland PG16', 20_000, 'Pending', 16],
  ['Pump impeller IP-7', 90, 'Pending', 21],
  ['Rubber gasket set', 800, 'Pending', 27],
  ['Motor mount plate', 450, 'Completed', -6],
  ['Valve body VB-3', 150, 'Completed', 2],
];

const { values } = parseArgs({
  options: {
    count: { type: 'string', default: String(SAMPLE_ORDERS.length) },
    reset: { type: 'boolean', default: false },
  },
});
const count = Number(values.count);
if (!Number.isInteger(count) || count < 1) throw new Error('--count must be a positive whole number');

loadEnvFile();
const config = loadConfig();
const database = openDatabase(config.databasePath);
const repository = new OrderRepository(database);
const clock = createClock(config.factoryTimeZone);

if (values.reset) database.exec("DELETE FROM orders; DELETE FROM sqlite_sequence WHERE name = 'orders'");

const existing = Object.values(repository.countByStatus()).reduce((sum, n) => sum + n, 0);
if (existing > 0) {
  console.log(`The database already has ${existing} orders. Use --reset to replace them.`);
} else {
  database.transaction(() => {
    for (let index = 0; index < count; index++) {
      const [productName, quantity, status, dueInDays] = SAMPLE_ORDERS[index % SAMPLE_ORDERS.length]!;
      const batch = Math.floor(index / SAMPLE_ORDERS.length);
      repository.insert({
        productName: batch === 0 ? productName : `${productName} (batch ${batch + 1})`,
        quantity,
        status,
        dueDate: addDays(clock.today(), dueInDays + (batch % 60)),
        createdAt: clock.now(),
      });
    }
  })();
  console.log(`Added ${count} orders to ${config.databasePath}`);
}
database.close();
