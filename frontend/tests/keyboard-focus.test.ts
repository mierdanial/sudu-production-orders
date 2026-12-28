import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../src/api/orders.ts';
import DashboardView from '../src/components/DashboardView.vue';
import type { Order } from '../src/types.ts';

vi.mock('../src/api/orders.ts');

const order: Order = {
  id: 7,
  productName: 'Gear shaft',
  quantity: 1200,
  status: 'Pending',
  dueDate: '2026-03-12',
  priority: { score: 88, level: 'High' },
  nextStatuses: ['In Progress'],
};

let dashboard: VueWrapper;

beforeEach(async () => {
  vi.mocked(api.fetchOrders).mockImplementation(async ({ page }) => ({
    data: [order],
    meta: {
      page, pageSize: 20, total: 21, totalPages: 2, today: '2026-03-10',
      statusCounts: { Pending: 21, 'In Progress': 0, Completed: 0 },
    },
  }));
  vi.mocked(api.createOrder).mockResolvedValue(order);
  // Focus only works on elements that are in the document.
  dashboard = mount(DashboardView, { attachTo: document.body, global: { plugins: [createPinia()] } });
  await flushPromises();
});
afterEach(() => dashboard.unmount());

/** Buttons take focus before they are pressed, by keyboard or by mouse. */
async function press(selector: string, text = '') {
  const button = dashboard.findAll<HTMLButtonElement>(selector).find((found) => found.text().includes(text))!;
  button.element.focus();
  await button.trigger('click');
  await flushPromises();
}

async function submitOrder() {
  await dashboard.get('#productName').setValue('Gear shaft');
  await dashboard.get('#quantity').setValue('1200');
  await dashboard.get('#dueDate').setValue('2026-03-12');
  await dashboard.get('form').trigger('submit');
  await flushPromises();
}

describe('keyboard focus on the dashboard', () => {
  it('moves into the form when it is opened, and back to its button after creating an order', async () => {
    await press('.board__new');
    expect(document.activeElement?.id).toBe('productName');

    await submitOrder();
    expect(document.activeElement).toBe(dashboard.get('.board__new').element);
  });

  it('moves to the list heading after changing page', async () => {
    await press('.pages button', 'Next');
    expect(document.activeElement?.id).toBe('orders-heading');
  });

  it('moves to the list heading after dismissing a message', async () => {
    await submitOrder();
    await press('.notice__dismiss');
    expect(document.activeElement?.id).toBe('orders-heading');
  });
});
