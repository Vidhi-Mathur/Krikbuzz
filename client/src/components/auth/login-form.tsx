'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { isApiError } from '@/lib/api/errors'
import { validateEmail, validateLogin, validatePassword } from '@/lib/validation'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { FieldError, Input } from '@/components/ui/input'
import { LoginValues } from '@/lib/api/types'

type FieldErrors = Partial<Record<keyof LoginValues, string>>

export function LoginForm({ nextPath }: { nextPath: string }){
    const router = useRouter()
    const { status, login } = useAuth()
    const [values, setValues] = useState<LoginValues>({ email: '', password: '' })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const emailRef = useRef<HTMLInputElement>(null)
    const passwordRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if(status === 'authenticated') router.replace(nextPath)
    }, [status, nextPath, router])

    const signupHref = nextPath !== '/' ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup'

    const updateField = (field: keyof LoginValues) => (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value
        setValues((previous) => ({ ...previous, [field]: value }))
        setErrors((previous) => ({ ...previous, [field]: undefined }))
        if(formError) setFormError(null)
    }

    const handleBlur = (field: keyof LoginValues) => () => {
        const message = field === 'email' ? validateEmail(values.email) : validatePassword(values.password, 'login')
        if(message) setErrors((previous) => ({ ...previous, [field]: message }))
    }

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if(submitting) return
        const nextErrors = validateLogin(values)
        setErrors(nextErrors)
        if(nextErrors.email || nextErrors.password){
        if(nextErrors.email) emailRef.current?.focus()
        else passwordRef.current?.focus()
        return
      }
      setSubmitting(true)
      setFormError(null)
      try {
        await login({ email: values.email.trim(), password: values.password })
        setValues({ email: '', password: '' })
        setErrors({})
        setFormError(null)
        router.replace(nextPath)
      } 
      catch(error){
        if(isApiError(error)){
          if(error.fieldErrors){
            setErrors((previous) => ({ ...previous, ...error.fieldErrors }))
          }
          setFormError(error.message)
          if(error.fieldErrors?.email) emailRef.current?.focus()
          else if(error.fieldErrors?.password) passwordRef.current?.focus()
        } 
    else 
        {
          setFormError('Something went wrong while signing in. Please try again.')
        }
      }
      finally {
        setSubmitting(false)
      }
    }

    return (
    <div className="rounded-xl border border-line bg-surface p-5 sm:p-7">
        <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
            Welcome back
        </p>
        <h1 className="font-display mt-2 text-3xl leading-[0.95] font-extrabold tracking-tight text-foreground uppercase sm:text-4xl">
            Sign in to Krikbuzz
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
            Pick up your predictions, leaderboard spot and fan-chat seat where you left off.
        </p>
        {formError? (
            <div role="alert" className="mt-5 rounded-lg border border-citrus/50 bg-citrus/10 px-3.5 py-3 text-sm leading-relaxed text-citrus">
                {formError}
            </div>
        ): null}
        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
                <label htmlFor="login-email" className="text-sm font-medium text-foreground">
                    Email
                </label>
                <Input id="login-email" ref={emailRef} type="email" inputMode="email" autoComplete="email" value={values.email} onChange={updateField('email')} onBlur={handleBlur('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'login-email-error' : undefined} placeholder="you@example.com" className="mt-1.5" required />
                <FieldError id="login-email-error" message={errors.email} />
            </div>
            <div>
                <label htmlFor="login-password" className="text-sm font-medium text-foreground">
                    Password
                </label>
                <div className="relative mt-1.5">
                    <Input id="login-password" ref={passwordRef} type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={values.password} onChange={updateField('password')} onBlur={handleBlur('password')} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'login-password-error' : undefined} placeholder="Your password" className="pr-11" required />
                    <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted transition-colors hover:text-foreground">
                        {showPassword? (
                            <EyeOff className="size-4" aria-hidden="true" />
                        ): (
                            <Eye className="size-4" aria-hidden="true" />
                        )}
                    </button>
                </div>
                <FieldError id="login-password-error" message={errors.password} />
            </div>
            <Button type="submit" size="lg" loading={submitting} className="w-full">
                {!submitting? <LogIn className="size-4" aria-hidden="true" />: null}
                {submitting? 'Signing in…' : 'Sign in'}
            </Button>
        </form>
        <p className="mt-5 text-center text-sm text-muted">
            New to Krikbuzz?{' '}
            <Link href={signupHref} className="font-medium text-orchid-soft underline-offset-4 transition-colors hover:text-foreground hover:underline">
                Create an account
            </Link>
        </p>
    </div>
    )
}