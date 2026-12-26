import { z } from 'zod'
import type { LoginValues, PredictionInput, SignupValues } from './api/types'
import { CHAT_MAX_LENGTH, OVERS_LIMIT, PASSWORD_MIN_LENGTH } from './constant'

export const PASSWORD_MAX_LENGTH = 128
export const ASK_MAX_LENGTH = 400

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your name.')
  .min(2, 'Name must be at least 2 characters.')
  .max(40, 'Name must be 40 characters or fewer.')

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .pipe(z.email('Enter a valid email address, like you@example.com.'))

export const passwordSchema = z
  .string()
  .min(1, 'Enter your password.')
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`)

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
})

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
})

export const predictionSchema = z.object({
  innings: z.number().int('Invalid innings.').min(1, 'Invalid innings.').max(2, 'Invalid innings.'),
  over: z
    .number()
    .int('Choose a valid over.')
    .min(1, 'Choose a valid over.')
    .max(OVERS_LIMIT, `Over cannot exceed ${OVERS_LIMIT}.`),
  bucket: z.enum(['0-5', '6-10', '11+'], {
    error: 'Choose a valid run bucket: 0–5, 6–10 or 11+.',
  }),
})

export const chatMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Write a message before sending.')
    .max(CHAT_MAX_LENGTH, `Messages are limited to ${CHAT_MAX_LENGTH} characters.`),
})

export const askQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, 'Enter a question for the match assistant.')
    .max(ASK_MAX_LENGTH, `Questions are limited to ${ASK_MAX_LENGTH} characters.`),
})

function collectFieldErrors<T extends string>(
  result: ReturnType<z.ZodType['safeParse']>,
): Partial<Record<T, string>> {
  const errors: Partial<Record<T, string>> = {}
  if (result.success) return errors
  for (const issue of result.error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as T] = issue.message
    }
  }
  return errors
}

export function validateName(value: string): string | null {
  const result = nameSchema.safeParse(value)
  return result.success ? null : (result.error.issues[0]?.message ?? 'Enter a valid name.')
}

export function validateEmail(value: string): string | null {
  const result = emailSchema.safeParse(value)
  return result.success ? null : (result.error.issues[0]?.message ?? 'Enter a valid email address.')
}

export function validatePassword(value: string, _mode?: 'login' | 'signup'): string | null {
  const result = passwordSchema.safeParse(value)
  return result.success ? null : (result.error.issues[0]?.message ?? 'Enter a valid password.')
}

export function validateSignup(values: SignupValues): Partial<Record<keyof SignupValues, string>> {
  return collectFieldErrors<keyof SignupValues>(signupSchema.safeParse(values))
}

export function validateLogin(values: LoginValues): Partial<Record<keyof LoginValues, string>> {
  return collectFieldErrors<keyof LoginValues>(loginSchema.safeParse(values))
}

export function validatePrediction(input: PredictionInput): string | null {
  const result = predictionSchema.safeParse(input)
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid prediction.')
}

export function validateChatMessage(text: string): string | null {
  const result = chatMessageSchema.safeParse({ text })
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid message.')
}

export function validateAskQuestion(question: string): string | null {
  const result = askQuestionSchema.safeParse({ question })
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid question.')
}

/** Only allow same-site relative redirects after authentication. */
export function sanitizeNextPath(next: string | string[] | null | undefined): string {
  const value = Array.isArray(next) ? next[0] : next
  if (!value) return '/'
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/'
  if (
    value === '/login' ||
    value.startsWith('/login?') ||
    value === '/signup' ||
    value.startsWith('/signup?')
  ) {
    return '/'
  }
  return value
}
