import { defineStore } from 'pinia';
import { reactive, ref } from 'vue';
import { messageFrom } from '../api/client.ts';
import { createOrder, fetchOrders, updateOrderStatus } from '../api/orders.ts';
import type { NewOrder, Order, OrderPage, OrderQuery, OrderStatus } from '../types.ts';

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([]);
  const meta = ref<OrderPage['meta'] | null>(null);
  const query = reactive<OrderQuery>({
    status: null,
    search: '',
    sort: 'priority',
    direction: 'desc',
    page: 1,
  });
  const loading = ref(false);
  const loadError = ref<string | null>(null);
  const updatingId = ref<number | null>(null);

  let latestRequest = 0;

  async function load(): Promise<void> {
    const thisRequest = ++latestRequest;
    loading.value = true;
    try {
      const page = await fetchOrders(query);
      if (thisRequest !== latestRequest) return; // a newer search or filter has replaced this one

      // The last order on the last page may have just left the current filter.
      if (query.page > page.meta.totalPages) {
        query.page = page.meta.totalPages;
        return load();
      }
      orders.value = page.data;
      meta.value = page.meta;
      loadError.value = null;
    } catch (error) {
      if (thisRequest === latestRequest) loadError.value = messageFrom(error);
    } finally {
      if (thisRequest === latestRequest) loading.value = false;
    }
  }

  /** Changing what is listed returns to page 1 unless a page is given. */
  function applyQuery(changes: Partial<OrderQuery>): Promise<void> {
    Object.assign(query, { page: 1 }, changes);
    return load();
  }

  // Position depends on server-side sorting, so both writes reload instead of patching the list.
  async function create(order: NewOrder): Promise<Order> {
    const created = await createOrder(order);
    await load();
    return created;
  }

  async function changeStatus(id: number, status: OrderStatus): Promise<void> {
    updatingId.value = id;
    try {
      await updateOrderStatus(id, status);
    } finally {
      // Also after a failure: a conflict means the list on screen is out of date.
      await load();
      updatingId.value = null;
    }
  }

  return { orders, meta, query, loading, loadError, updatingId, load, applyQuery, create, changeStatus };
});
