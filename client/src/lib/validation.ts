import { LoginValues, SignupValues } from "./api/types"
import { EMAIL_PATTERN, PASSWORD_MIN_LENGTH } from "./constant"

export function validateName(value: string): string | null {
    const trimmed = value.trim()
    if(!trimmed) return 'Enter your name.'
    if(trimmed.length < 2) return 'Name must be at least 2 characters.'
    if(trimmed.length > 40) return 'Name must be 40 characters or fewer.'
    return null
}

export function validateEmail(value: string): string | null {
    const trimmed = value.trim()
    if(!trimmed) return 'Enter your email address.'
    if(!EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address, like you@example.com.'
    return null
}   

export function validatePassword(value: string, mode: 'login' | 'signup'): string | null {
    if(!value) return 'Enter your password.'
    if(mode === 'signup'){
        if(value.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`
        if(value.length > 128) return 'Password must be 128 characters or fewer.'
    }
    return null
}

export function validateSignup(values: SignupValues): Partial<Record<keyof SignupValues, string>> {
    const errors: Partial<Record<keyof SignupValues, string>> = {}
    const name = validateName(values.name)
    const email = validateEmail(values.email)
    const password = validatePassword(values.password, 'signup')
    if(name) errors.name = name
    if(email) errors.email = email
    if(password) errors.password = password
    return errors
}

export function validateLogin(values: LoginValues): Partial<Record<keyof LoginValues, string>> {
    const errors: Partial<Record<keyof LoginValues, string>> = {}
    const email = validateEmail(values.email)
    const password = validatePassword(values.password, 'login')
    if(email) errors.email = email
    if(password) errors.password = password
    return errors
}

/** Only allow same-site relative redirects after authentication. */
export function sanitizeNextPath(next: string | string[] | null | undefined): string {
    const value = Array.isArray(next) ? next[0] : next
    if(!value) return '/'
    if(!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/'
    if(value === '/login' || value.startsWith('/login?') || value === '/signup' || value.startsWith('/signup?')){
        return '/'
    }
    return value
}
