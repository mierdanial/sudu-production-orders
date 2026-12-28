<script setup lang="ts">
import { nextTick, reactive, ref, useTemplateRef } from 'vue';
import { ApiError, messageFrom } from '../api/client.ts';
import type { NewOrder, Order } from '../types.ts';

const props = defineProps<{
  today: string | null;
  create: (order: NewOrder) => Promise<Order>;
}>();
const emit = defineEmits<{ created: [order: Order] }>();

type FieldName = keyof NewOrder;

const form = useTemplateRef('form');
const values = reactive({ productName: '', quantity: '' as number | '', dueDate: '' });
const errors = ref<Partial<Record<FieldName, string>>>({});
const formError = ref('');
const submitting = ref(false);

/** Catches common slips immediately. The server repeats these checks and has the final say. */
function validate(): Partial<Record<FieldName, string>> {
  const found: Partial<Record<FieldName, string>> = {};
  if (!values.productName.trim()) found.productName = 'Enter a product name';
  if (values.quantity === '') found.quantity = 'Enter a quantity';
  else if (!Number.isInteger(values.quantity) || values.quantity < 1) {
    found.quantity = 'Enter a whole number of 1 or more';
  }
  if (!values.dueDate) found.dueDate = 'Choose a due date';
  else if (props.today && values.dueDate < props.today) found.dueDate = 'Choose today or a later date';
  return found;
}

async function submit() {
  formError.value = '';
  errors.value = validate();
  if (Object.keys(errors.value).length) return focusFirstError();

  submitting.value = true;
  try {
    const order = await props.create({ ...values, quantity: Number(values.quantity) });
    Object.assign(values, { productName: '', quantity: '', dueDate: '' });
    emit('created', order);
  } catch (error) {
    const details = error instanceof ApiError ? error.details : [];
    errors.value = Object.fromEntries(details.map(({ field, message }) => [field, message]));
    if (details.length) await focusFirstError();
    else formError.value = messageFrom(error);
  } finally {
    submitting.value = false;
  }
}

async function focusFirstError() {
  await nextTick();
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

const errorProps = (field: FieldName) => ({
  'aria-invalid': errors.value[field] ? true : undefined,
  'aria-describedby': errors.value[field] ? `${field}-error` : undefined,
});
</script>

<template>
  <form ref="form" class="order-form" novalidate aria-labelledby="form-heading" @submit.prevent="submit">
    <h2 id="form-heading">New order</h2>
    <p v-if="formError" class="notice notice--error" role="alert">{{ formError }}</p>

    <div class="field">
      <label class="field__label" for="productName">Product name</label>
      <input
        id="productName"
        v-model="values.productName"
        maxlength="120"
        autocomplete="off"
        required
        v-bind="errorProps('productName')"
      />
      <p v-if="errors.productName" id="productName-error" class="field__error">{{ errors.productName }}</p>
    </div>

    <div class="field">
      <label class="field__label" for="quantity">Quantity</label>
      <input
        id="quantity"
        v-model.number="values.quantity"
        type="number"
        min="1"
        step="1"
        inputmode="numeric"
        required
        v-bind="errorProps('quantity')"
      />
      <p v-if="errors.quantity" id="quantity-error" class="field__error">{{ errors.quantity }}</p>
    </div>

    <div class="field">
      <label class="field__label" for="dueDate">Due date</label>
      <input
        id="dueDate"
        v-model="values.dueDate"
        type="date"
        :min="today ?? undefined"
        required
        v-bind="errorProps('dueDate')"
      />
      <p v-if="errors.dueDate" id="dueDate-error" class="field__error">{{ errors.dueDate }}</p>
    </div>

    <button class="button button--primary" :disabled="submitting">
      {{ submitting ? 'Creating…' : 'Create order' }}
    </button>
  </form>
</template>

<style scoped>
.order-form {
  display: grid;
  gap: 1.125rem;
  padding: 1.5rem;
  background: var(--sheet);
  border-radius: 4px;
  border-top: 8px solid var(--amber);
}
</style>
