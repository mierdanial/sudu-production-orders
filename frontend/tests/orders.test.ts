import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/client.ts';
import * as api from '../src/api/orders.ts';
import OrderForm from '../src/components/OrderForm.vue';
import OrderTable from '../src/components/OrderTable.vue';
import { useOrdersStore } from '../src/stores/orders.ts';
import type { Order, OrderPage } from '../src/types.ts';

vi.mock('../src/api/orders.ts');

const TODAY = '2026-03-10';

const pendingOrder: Order = {
  id: 7,
  productName: 'Gear shaft',
  quantity: 1200,
  status: 'Pending',
  dueDate: '2026-03-12',
  priority: { score: 88, level: 'High' },
  nextStatuses: ['In Progress'],
};
const completedOrder: Order = {
  ...pendingOrder, id: 8, status: 'Completed', priority: null, nextStatuses: [],
};

const pageOf = (data: Order[], meta: Partial<OrderPage['meta']> = {}): OrderPage => ({
  data,
  meta: {
    page: 1, pageSize: 20, total: data.length, totalPages: 1, today: TODAY,
    statusCounts: { Pending: 0, 'In Progress': 0, Completed: 0 },
    ...meta,
  },
});

beforeEach(() => {
  vi.resetAllMocks();
});

describe('OrderTable', () => {
  const mountTable = (orders: Order[], filtered = false) =>
    mount(OrderTable, {
      props: {
        orders, filtered, today: TODAY, sort: 'priority', direction: 'desc', busy: false, updatingId: null,
      },
    });

  it('shows every required column for an order', () => {
    const text = mountTable([pendingOrder]).get('tbody tr').text();

    for (const value of ['PO-00007', 'Gear shaft', '1,200', 'Pending', '12 Mar 2026', '2 days left']) {
      expect(text).toContain(value);
    }
  });

  it('offers only the moves the server allows', async () => {
    const table = mountTable([pendingOrder, completedOrder]);
    const buttons = table.findAll('tbody button');

    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.attributes('aria-label')).toBe('Start: PO-00007');
    await buttons[0]!.trigger('click');
    expect(table.emitted('changeStatus')).toEqual([[pendingOrder, 'In Progress']]);
  });

  it('reverses the active sort and exposes it to assistive technology', async () => {
    const table = mountTable([pendingOrder]);
    const priority = table.findAll('th').find((header) => header.text().startsWith('Priority'))!;

    expect(priority.attributes('aria-sort')).toBe('descending');
    await priority.get('button').trigger('click');
    expect(table.emitted('sort')).toEqual([['priority', 'asc']]);
  });

  it('explains an empty list differently when a filter caused it', () => {
    expect(mountTable([]).text()).toContain('Create the first one');
    expect(mountTable([], true).text()).toContain('No orders match');
  });
});

describe('OrderForm', () => {
  const fill = async (form: ReturnType<typeof mount>, name: string, quantity: string, due: string) => {
    await form.get('#productName').setValue(name);
    await form.get('#quantity').setValue(quantity);
    await form.get('#dueDate').setValue(due);
    await form.get('form').trigger('submit');
    await flushPromises();
  };

  it('explains invalid fields without calling the API', async () => {
    const create = vi.fn();
    const form = mount(OrderForm, { props: { today: TODAY, create } });
    await fill(form, ' ', '0', '2026-03-09');

    expect(form.findAll('.field__error').map((error) => error.text())).toEqual([
      'Enter a product name',
      'Enter a whole number of 1 or more',
      'Choose today or a later date',
    ]);
    expect(form.get('#quantity').attributes('aria-describedby')).toBe('quantity-error');
    expect(create).not.toHaveBeenCalled();
  });

  it('submits a valid order, then clears the form', async () => {
    const create = vi.fn().mockResolvedValue(pendingOrder);
    const form = mount(OrderForm, { props: { today: TODAY, create } });
    await fill(form, 'Gear shaft', '1200', '2026-03-12');

    expect(create).toHaveBeenCalledWith({ productName: 'Gear shaft', quantity: 1200, dueDate: '2026-03-12' });
    expect(form.emitted('created')).toEqual([[pendingOrder]]);
    expect((form.get('#productName').element as HTMLInputElement).value).toBe('');
  });

  it('shows server field errors beside the field and keeps what was typed', async () => {
    const create = vi.fn().mockRejectedValue(
      new ApiError('Invalid', 400, [{ field: 'quantity', message: 'Quantity must be 1,000,000 or fewer' }]),
    );
    const form = mount(OrderForm, { props: { today: TODAY, create } });
    await fill(form, 'Gear shaft', '2000000', '2026-03-12');

    expect(form.get('#quantity-error').text()).toBe('Quantity must be 1,000,000 or fewer');
    expect((form.get('#productName').element as HTMLInputElement).value).toBe('Gear shaft');
  });
});

describe('orders store', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('ignores a slow response that a newer request has replaced', async () => {
    let finishSlow!: (page: OrderPage) => void;
    vi.mocked(api.fetchOrders)
      .mockReturnValueOnce(new Promise((resolve) => (finishSlow = resolve)))
      .mockResolvedValueOnce(pageOf([completedOrder]));
    const store = useOrdersStore();

    const slow = store.applyQuery({ search: 'g' });
    await store.applyQuery({ search: 'gear' });
    finishSlow(pageOf([pendingOrder]));
    await slow;

    expect(store.orders).toEqual([completedOrder]);
    expect(store.loading).toBe(false);
  });

  it('steps back when the current page no longer exists', async () => {
    vi.mocked(api.fetchOrders)
      .mockResolvedValueOnce(pageOf([], { page: 3, totalPages: 2 }))
      .mockResolvedValueOnce(pageOf([pendingOrder], { page: 2, totalPages: 2 }));
    const store = useOrdersStore();

    await store.applyQuery({ page: 3 });

    expect(store.query.page).toBe(2);
    expect(store.orders).toEqual([pendingOrder]);
  });

  it('reloads after a rejected status change so the list shows the truth', async () => {
    vi.mocked(api.updateOrderStatus).mockRejectedValue(new ApiError('Changed by someone else', 409));
    vi.mocked(api.fetchOrders).mockResolvedValue(pageOf([completedOrder]));
    const store = useOrdersStore();

    await expect(store.changeStatus(8, 'In Progress')).rejects.toThrow('Changed by someone else');
    expect(store.orders).toEqual([completedOrder]);
    expect(store.updatingId).toBeNull();
  });
});
