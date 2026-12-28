import { daysBetween } from '../clock.ts';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface Priority {
  /** 0 (can wait) to 100 (needs attention now). */
  score: number;
  level: PriorityLevel;
}

const URGENCY_WEIGHT = 0.7;
const SIZE_WEIGHT = 0.3;
const PLANNING_HORIZON_DAYS = 30;
const OVERDUE_FLOOR = 90;
const LARGE_ORDER_QUANTITY = 10_000;

/**
 * Scores an open order from its due date and quantity.
 *
 * Overdue orders score 90 to 100, above everything not yet late, with size breaking ties.
 * Other orders score 0 to 90: urgency rises linearly from 30 days out to the due date, and size
 * is logarithmic, so 100 vs 1,000 units matters as much as 1,000 vs 10,000.
 *
 * This is a transparent rule, not a trained model. A model can replace it behind this signature.
 */
export function scorePriority(quantity: number, dueDate: string, today: string): number {
  const daysLeft = daysBetween(today, dueDate);
  const size = clampToUnit(Math.log10(quantity) / Math.log10(LARGE_ORDER_QUANTITY));
  if (daysLeft < 0) return Math.round(OVERDUE_FLOOR + (100 - OVERDUE_FLOOR) * size);

  const urgency = clampToUnit(1 - daysLeft / PLANNING_HORIZON_DAYS);
  return Math.round(OVERDUE_FLOOR * (URGENCY_WEIGHT * urgency + SIZE_WEIGHT * size));
}

export function priorityLevel(score: number): PriorityLevel {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

const clampToUnit = (value: number) => Math.min(1, Math.max(0, value));
