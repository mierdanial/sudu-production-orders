<script setup lang="ts">
import { formatDate, formatOrderNumber, formatQuantity } from '../format.ts';
import type { Order, OrderQuery, OrderStatus, SortField } from '../types.ts';
import DueRunway from './DueRunway.vue';
import StatusMark from './StatusMark.vue';

const props = defineProps<{
  orders: Order[];
  today: string;
  sort: SortField;
  direction: OrderQuery['direction'];
  busy: boolean;
  updatingId: number | null;
  filtered: boolean;
}>();
const emit = defineEmits<{
  sort: [field: SortField, direction: OrderQuery['direction']];
  changeStatus: [order: Order, status: OrderStatus];
}>();

const COLUMNS: { label: string; field?: SortField; firstDirection?: OrderQuery['direction'] }[] = [
  { label: 'Order ID', field: 'id', firstDirection: 'desc' },
  { label: 'Product name', field: 'productName', firstDirection: 'asc' },
  { label: 'Quantity', field: 'quantity', firstDirection: 'desc' },
  { label: 'Status' },
  { label: 'Due date', field: 'dueDate', firstDirection: 'asc' },
  { label: 'Priority', field: 'priority', firstDirection: 'desc' },
];

const ACTION_LABELS: Record<OrderStatus, string> = {
  Pending: 'Pause',
  'In Progress': 'Start',
  Completed: 'Complete',
};

function sortBy(field: SortField, firstDirection: OrderQuery['direction'] = 'asc') {
  const reversed = props.direction === 'asc' ? 'desc' : 'asc';
  emit('sort', field, props.sort === field ? reversed : firstDirection);
}

function ariaSort(field?: SortField) {
  if (!field) return undefined;
  if (field !== props.sort) return 'none';
  return props.direction === 'asc' ? 'ascending' : 'descending';
}
</script>

<template>
  <!-- Roles are explicit because the narrow layout changes display, which strips table semantics. -->
  <table v-if="orders.length" class="orders" role="table" :aria-busy="busy" aria-labelledby="orders-heading">
    <thead role="rowgroup">
      <tr role="row">
        <th
          v-for="column in COLUMNS"
          :key="column.label"
          role="columnheader"
          scope="col"
          :class="{ number: column.field === 'quantity' }"
          :aria-sort="ariaSort(column.field)"
        >
          <button v-if="column.field" class="sort" @click="sortBy(column.field, column.firstDirection)">
            {{ column.label }}
            <span class="sort__arrow" aria-hidden="true">{{
              column.field === sort ? (direction === 'asc' ? '▲' : '▼') : ''
            }}</span>
          </button>
          <template v-else>{{ column.label }}</template>
        </th>
        <th role="columnheader" scope="col">Update status</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <tr v-for="order in orders" :key="order.id" role="row" :data-order="order.id">
        <td role="cell" class="cell-id">{{ formatOrderNumber(order.id) }}</td>
        <td role="cell" class="cell-product">{{ order.productName }}</td>
        <td role="cell" class="cell-quantity number">
          {{ formatQuantity(order.quantity) }}<span class="unit"> units</span>
        </td>
        <td role="cell" class="cell-status"><StatusMark :status="order.status" /></td>
        <td role="cell" class="cell-due">
          <DueRunway v-if="order.status !== 'Completed'" :due-date="order.dueDate" :today="today" />
          <template v-else>{{ formatDate(order.dueDate) }}</template>
        </td>
        <td role="cell" class="cell-priority">
          <span v-if="order.priority" :class="`priority priority--${order.priority.level.toLowerCase()}`">
            {{ order.priority.level }} <span class="priority__score">{{ order.priority.score }}</span>
          </span>
          <span v-else class="none">None</span>
        </td>
        <td role="cell" class="cell-actions">
          <button
            v-for="status in order.nextStatuses"
            :key="status"
            class="button button--small"
            :disabled="updatingId === order.id"
            :aria-label="`${ACTION_LABELS[status]}: ${formatOrderNumber(order.id)}`"
            @click="emit('changeStatus', order, status)"
          >
            {{ ACTION_LABELS[status] }}
          </button>
          <span v-if="!order.nextStatuses.length" class="none">Finished</span>
        </td>
      </tr>
    </tbody>
  </table>

  <p v-else class="empty">
    {{
      filtered
        ? 'No orders match. Try a different status or search.'
        : 'No production orders yet. Create the first one with the new order form.'
    }}
  </p>
</template>

<style scoped>
.orders {
  width: 100%;
  border-collapse: collapse;
  background: var(--sheet);
  border-radius: 4px;
  overflow: hidden;
}
.orders[aria-busy='true'] tbody {
  opacity: 0.6;
}
th,
td {
  padding: 0.75rem 0.625rem;
  text-align: left;
  vertical-align: middle;
}
th {
  background: var(--enamel-tint);
  font-weight: 600;
  font-size: 0.9375rem;
  white-space: nowrap;
}
tbody tr + tr {
  border-top: 1px solid var(--line);
}
.number {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.sort {
  padding: 0.25rem 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
}
.sort:hover {
  text-decoration: underline;
  text-underline-offset: 0.25em;
}
.sort__arrow {
  display: inline-block;
  width: 0.75rem;
  font-size: 0.625rem;
  vertical-align: middle;
}
.cell-id {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.cell-product {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.unit {
  display: none;
}
.priority {
  white-space: nowrap;
  font-weight: 500;
}
.priority--high {
  color: var(--red);
  font-weight: 600;
}
.priority--low,
.none {
  color: var(--muted);
}
.priority__score {
  font-variant-numeric: tabular-nums;
}
.cell-actions {
  white-space: nowrap;
}
.cell-actions .button + .button {
  margin-left: 0.375rem;
}
.empty {
  padding: 3.5rem 1.5rem;
  background: var(--sheet);
  border-radius: 4px;
  text-align: center;
  color: var(--muted);
}

/* Each order becomes a job ticket. */
@media (max-width: 64rem) {
  .orders {
    background: none;
  }
  .orders {
    display: block;
  }
  tbody {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 21rem), 1fr));
    gap: 0.625rem;
  }
  thead {
    display: none;
  }
  tbody tr {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.625rem 1rem;
    padding: 1rem;
    background: var(--sheet);
    border-radius: 4px;
  }
  tbody tr + tr {
    border-top: 0;
  }
  td {
    padding: 0;
  }
  .cell-id {
    order: 1;
  }
  .cell-status {
    order: 2;
  }
  .cell-product {
    order: 3;
    font-size: 1.125rem;
  }
  .cell-quantity {
    order: 4;
  }
  .unit {
    display: inline;
  }
  .cell-due {
    order: 5;
    grid-column: 1 / -1;
  }
  .cell-actions {
    order: 6;
  }
  .cell-priority {
    order: 7;
    align-self: center;
    text-align: right;
  }
}
</style>
