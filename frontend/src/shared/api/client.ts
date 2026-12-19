interface ErrorBody {
  error?: { code: string; message: string; fields?: Record<string, string> }
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
  }
}

export async function api<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT'
  token?: string
  body?: object
  signal?: AbortSignal
} = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`)
  if (options.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? 'GET',
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'omit',
    cache: 'no-store',
    headers,
    signal: options.signal,
  })

  if (!response.ok) {
    const payload: ErrorBody | null = await response.json().catch(() => null)
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? 'Сталася помилка. Спробуйте ще раз.',
    )
  }

  return response.json() as Promise<T>
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Не вдалося з’єднатися із сервером.'
}
