const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatOrderNumber = (id: number) => `PO-${String(id).padStart(5, '0')}`;
export const formatQuantity = (quantity: number) => quantity.toLocaleString('en');
export const formatDate = (date: string) => dateFormat.format(new Date(date));

export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

export function describeDaysLeft(days: number): string {
  if (days === 0) return 'Due today';
  const count = Math.abs(days);
  const unit = count === 1 ? 'day' : 'days';
  return days < 0 ? `${count} ${unit} overdue` : `${count} ${unit} left`;
}
