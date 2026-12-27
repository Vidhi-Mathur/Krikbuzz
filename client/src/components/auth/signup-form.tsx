'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import { isApiError } from '@/lib/api/errors'
import { validateEmail, validateName, validatePassword, validateSignup,
} from '@/lib/validation'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { FieldError, Input } from '@/components/ui/input'
import { SignupValues } from '@/lib/api/types'
import { PASSWORD_MIN_LENGTH } from '@/lib/constant'

type FieldErrors = Partial<Record<keyof SignupValues, string>>

export function SignupForm({ nextPath }: { nextPath: string }){
    const router = useRouter()
    const { status, signup } = useAuth()
    const [values, setValues] = useState<SignupValues>({ name: '', email: '', password: '' })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const nameRef = useRef<HTMLInputElement>(null)
    const emailRef = useRef<HTMLInputElement>(null)
    const passwordRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
      if(status === 'authenticated') router.replace(nextPath)
    }, [status, nextPath, router])

    const loginHref = nextPath !== '/' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'

    const updateField = (field: keyof SignupValues) => (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value
        setValues((previous) => ({ ...previous, [field]: value }))
        setErrors((previous) => ({ ...previous, [field]: undefined }))
        if(formError) setFormError(null)
    }

    const handleBlur = (field: keyof SignupValues) => () => {
        const message = field === 'name'? validateName(values.name): field === 'email'? validateEmail(values.email): validatePassword(values.password, 'signup')
        if(message) setErrors((previous) => ({ ...previous, [field]: message }))
    }

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
        if(submitting) return
        const nextErrors = validateSignup(values)
        setErrors(nextErrors)
        if(nextErrors.name || nextErrors.email || nextErrors.password){
            if(nextErrors.name) nameRef.current?.focus()
            else if(nextErrors.email) emailRef.current?.focus()
            else passwordRef.current?.focus()
            return
        }
        setSubmitting(true)
        setFormError(null)
        try {
            await signup({ name: values.name.trim(), email: values.email.trim(), password: values.password })
            setValues({ name: '', email: '', password: '' })
            setErrors({})
            setFormError(null)
            router.replace(nextPath)
        } 
        catch (error){
            if(isApiError(error)){
                if(error.fieldErrors){
                    setErrors((previous) => ({ ...previous, ...error.fieldErrors }))
                }
                setFormError(error.message)
                if(error.fieldErrors?.name) nameRef.current?.focus()
                else if(error.fieldErrors?.email) emailRef.current?.focus()
                else if(error.fieldErrors?.password) passwordRef.current?.focus()
            } 
            else {
                setFormError('Something went wrong while creating your account. Please try again.')
            }
        }
        finally {
            setSubmitting(false)
        }
    }

    return (
    <div className="rounded-xl border border-line bg-surface p-5 sm:p-7">
        <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
          Join the room
        </p>
        <h1 className="font-display mt-2 text-3xl leading-[0.95] font-extrabold tracking-tight text-foreground uppercase sm:text-4xl">
          Create your Krikbuzz account
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          One account keeps your over predictions, leaderboard points and fan-chat name together.
        </p>
        {formError ? (
            <div role="alert" className="mt-5 rounded-lg border border-citrus/50 bg-citrus/10 px-3.5 py-3 text-sm leading-relaxed text-citrus">
                {formError}
            </div>
        ): null}
        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
                <label htmlFor="signup-name" className="text-sm font-medium text-foreground">
                    Display name
                </label>
                <Input id="signup-name" ref={nameRef} type="text" autoComplete="name" value={values.name} onChange={updateField('name')} onBlur={handleBlur('name')} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'signup-name-error' : undefined} placeholder="How you'll appear on the leaderboard" className="mt-1.5" required />
                <FieldError id="signup-name-error" message={errors.name} />
            </div>
            <div>
                <label htmlFor="signup-email" className="text-sm font-medium text-foreground">
                    Email
                </label>
                <Input id="signup-email" ref={emailRef} type="email" inputMode="email" autoComplete="email" value={values.email} onChange={updateField('email')} onBlur={handleBlur('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'signup-email-error' : undefined} placeholder="you@example.com" className="mt-1.5" required />
                <FieldError id="signup-email-error" message={errors.email} />
            </div>
            <div>
                <label htmlFor="signup-password" className="text-sm font-medium text-foreground">
                  Password
                </label>
                <div className="relative mt-1.5">
                    <Input id="signup-password" ref={passwordRef} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={values.password} onChange={updateField('password')} onBlur={handleBlur('password')} aria-invalid={Boolean(errors.password)} aria-describedby={   errors.password ? 'signup-password-error' : 'signup-password-hint' } placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`} className="pr-11" required />
                    <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword? 'Hide password': 'Show password'} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted transition-colors hover:text-foreground">
                    {showPassword? (
                        <EyeOff className="size-4" aria-hidden="true" />
                    ): (
                        <Eye className="size-4" aria-hidden="true" />
                    )}
                    </button>
                </div>
                <FieldError id="signup-password-error" message={errors.password} />
                {!errors.password? (
                <p id="signup-password-hint" className="mt-1.5 text-xs text-subtle">
                    Use at least {PASSWORD_MIN_LENGTH} characters.
                </p>
                ): null}
            </div>
            <Button type="submit" size="lg" loading={submitting} className="w-full">
                {!submitting ? <UserPlus className="size-4" aria-hidden="true" /> : null}
                {submitting ? 'Creating account…' : 'Create account'}
            </Button>
        </form>
        <p className="mt-5 text-center text-sm text-muted">
            Already have an account?{' '}
            <Link href={loginHref} className="font-medium text-orchid-soft underline-offset-4 transition-colors hover:text-foreground hover:underline">
                Sign in
            </Link>
        </p>
        <p className="mt-3 text-center text-xs leading-relaxed text-subtle">
            By joining, you agree to keep the fan chat respectful and free of spam.
        </p>
    </div>
    )
}
