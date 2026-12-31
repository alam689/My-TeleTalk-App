/** A failure the service named. `code` maps 1:1 onto an `error.*` i18n key. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    /** Typed facts the message needs, such as attempts left. */
    readonly data: Record<string, number> = {},
  ) {
    super(code)
    this.name = 'ApiError'
  }
}

export const errorKey = (err: unknown): string =>
  err instanceof ApiError ? `error.${err.code}` : 'error.unknown'

export const errorData = (err: unknown): Record<string, number> =>
  err instanceof ApiError ? err.data : {}
