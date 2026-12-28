-- Applied on every start, so each statement must be safe to repeat.
CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  status       TEXT    NOT NULL DEFAULT 'Pending'
                       CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  due_date     TEXT    NOT NULL, -- calendar day, YYYY-MM-DD
  created_at   TEXT    NOT NULL, -- ISO 8601 UTC
  updated_at   TEXT    NOT NULL
);

-- Status is filtered and counted on every list request; due date is the common sort within it.
CREATE INDEX IF NOT EXISTS idx_orders_status_due_date ON orders (status, due_date);
CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders (due_date);
