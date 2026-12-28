<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef } from 'vue';
import { messageFrom } from '../api/client.ts';
import { formatOrderNumber } from '../format.ts';
import { useAuthStore } from '../stores/auth.ts';
import { useOrdersStore } from '../stores/orders.ts';
import type { Order, OrderStatus } from '../types.ts';
import ConfirmDialog from './ConfirmDialog.vue';
import OrderForm from './OrderForm.vue';
import OrderTable from './OrderTable.vue';
import OrderToolbar from './OrderToolbar.vue';
import PageControls from './PageControls.vue';

const auth = useAuthStore();
const store = useOrdersStore();

const notice = ref<{ kind: 'success' | 'error'; text: string } | null>(null);
const formOpen = ref(false); // only matters on narrow screens; wide screens always show the form
const completing = ref<Order | null>(null);
const heading = useTemplateRef('heading');
const newOrderButton = useTemplateRef('newOrderButton');

onMounted(store.load);

function announceCreated(order: Order) {
  notice.value = { kind: 'success', text: `${formatOrderNumber(order.id)} created for ${order.productName}.` };
  if (formOpen.value) {
    formOpen.value = false;
    newOrderButton.value?.focus();
  }
}

async function toggleForm() {
  formOpen.value = !formOpen.value;
  if (!formOpen.value) return;
  // The form appears above the list but comes after it in the page, so take the user there.
  await nextTick();
  document.getElementById('productName')?.focus();
}

function dismissNotice() {
  notice.value = null;
  heading.value?.focus();
}

/** Starts reading at the top of the new page. Next and Previous can also become disabled. */
async function goToPage(page: number) {
  await store.applyQuery({ page });
  heading.value?.focus();
}

function requestStatus(order: Order, status: OrderStatus) {
  // Completed is final, so it is the one move worth confirming.
  if (status === 'Completed') completing.value = order;
  else void changeStatus(order, status);
}

async function confirmCompletion() {
  const order = completing.value;
  completing.value = null;
  if (order) await changeStatus(order, 'Completed');
}

async function changeStatus(order: Order, status: OrderStatus) {
  try {
    await store.changeStatus(order.id, status);
    notice.value = { kind: 'success', text: `${formatOrderNumber(order.id)} is now ${status}.` };
  } catch (error) {
    notice.value = { kind: 'error', text: messageFrom(error) };
  }
  await restoreFocus(order.id);
}

/** The pressed button is replaced by the next action, which would drop keyboard users at the page top. */
async function restoreFocus(orderId: number) {
  await nextTick();
  if (document.activeElement && document.activeElement !== document.body) return;
  const nextAction = document.querySelector<HTMLElement>(`[data-order="${orderId}"] button`);
  (nextAction ?? heading.value)?.focus();
}
</script>

<template>
  <header class="masthead">
    <h1>Production orders</h1>
    <button class="button button--on-enamel" @click="auth.signOut">Sign out</button>
  </header>

  <main class="layout">
    <section class="board" aria-labelledby="orders-heading">
      <div class="board__top">
        <h2 id="orders-heading" ref="heading" tabindex="-1">Order schedule</h2>
        <button
          ref="newOrderButton"
          class="button button--primary board__new"
          :aria-expanded="formOpen"
          aria-controls="new-order"
          @click="toggleForm"
        >
          {{ formOpen ? 'Close form' : 'New order' }}
        </button>
      </div>

      <div class="board__notice" aria-live="polite">
        <p v-if="notice" class="notice" :class="`notice--${notice.kind}`">
          {{ notice.text }}
          <button class="notice__dismiss" aria-label="Dismiss message" @click="dismissNotice">×</button>
        </p>
      </div>

      <OrderToolbar
        :query="store.query"
        :status-counts="store.meta?.statusCounts ?? null"
        @change="store.applyQuery"
      />

      <div v-if="store.loadError" class="notice notice--error" role="alert">
        {{ store.loadError }}
        <button class="button" @click="store.load">Try again</button>
      </div>

      <OrderTable
        v-if="store.meta"
        :orders="store.orders"
        :today="store.meta.today"
        :sort="store.query.sort"
        :direction="store.query.direction"
        :busy="store.loading"
        :updating-id="store.updatingId"
        :filtered="Boolean(store.query.search || store.query.status)"
        @sort="(sort, direction) => store.applyQuery({ sort, direction })"
        @change-status="requestStatus"
      />
      <p v-else-if="store.loading" class="board__loading">Loading orders…</p>

      <PageControls
        v-if="store.meta && store.meta.total > 0"
        :page="store.meta.page"
        :page-size="store.meta.pageSize"
        :total="store.meta.total"
        :total-pages="store.meta.totalPages"
        @go="goToPage"
      />
    </section>

    <aside id="new-order" class="side" :class="{ 'side--open': formOpen }">
      <OrderForm :today="store.meta?.today ?? null" :create="store.create" @created="announceCreated" />
    </aside>
  </main>

  <ConfirmDialog
    :open="completing !== null"
    :title="completing ? `Complete ${formatOrderNumber(completing.id)}?` : ''"
    confirm-label="Complete order"
    @confirm="confirmCompletion"
    @cancel="completing = null"
  >
    Completed orders are final and cannot be moved back.
  </ConfirmDialog>
</template>

<style scoped>
.masthead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem clamp(1rem, 3vw, 2.5rem);
  background: var(--enamel);
  color: #fff;
}
.masthead h1 {
  font-size: 1.5rem;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 17rem;
  align-items: start;
  gap: 2rem;
  max-width: 96rem;
  margin: 0 auto;
  padding: 1.75rem clamp(1rem, 3vw, 2.5rem) 3rem;
}
.board {
  display: grid;
  gap: 1rem;
  min-width: 0;
}
.board__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.board__new {
  display: none;
}
.board__notice:empty {
  margin-top: -1rem; /* must stay rendered to announce messages, so cancel its grid gap */
}
.board__loading {
  padding: 3rem 0;
  color: var(--muted);
}
.side {
  position: sticky;
  top: 1.5rem;
}

@media (max-width: 86rem) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.25rem;
  }
  .board__new {
    display: inline-flex;
  }
  .side {
    display: none;
    position: static;
    order: -1;
  }
  .side--open {
    display: block;
  }
}
</style>
