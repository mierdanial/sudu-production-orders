export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: FieldError[] = [],
  ) {
    super(message);
  }
}

interface Session {
  token: () => string | null;
  onExpired: () => void;
}

let session: Session = { token: () => null, onExpired: () => {} };

/** Lets the auth store supply the token without the API layer depending on Pinia. */
export function connectSession(connected: Session): void {
  session = connected;
}

export async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = session.token();
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  // A proxy or gateway failure may not return JSON.
  const payload = await response.json().catch(() => null);
  if (response.ok) return payload as T;

  if (response.status === 401 && token) session.onExpired();
  throw new ApiError(
    payload?.error?.message ?? 'The server did not respond as expected. Try again in a moment.',
    response.status,
    payload?.error?.details,
  );
}

export const messageFrom = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Reload the page and try again.';
