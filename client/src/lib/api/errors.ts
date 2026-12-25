import { ApiErrorOptions } from "./types"

/** Normalised error raised by the API client. */
export class ApiError extends Error {
    readonly status: number
    readonly code: string
    readonly retryAfterMs?: number
    readonly fieldErrors?: Record<string, string>
    constructor(status: number, message: string, options: ApiErrorOptions = {}){
        super(message)
        this.name = 'ApiError'
        this.status = status
        this.code = options.code ?? 'error'
        this.retryAfterMs = options.retryAfterMs
        this.fieldErrors = options.fieldErrors
    }
}

export function isApiError(error: unknown): error is ApiError {
    return error instanceof ApiError
}

export function errorMessage(error: unknown): string {
    if(error instanceof ApiError) return error.message
    if(error instanceof Error && error.message) return error.message
    return 'Something went wrong. Please try again.'
}
