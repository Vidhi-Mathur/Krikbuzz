import { forwardRef } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ButtonProps, ButtonSize, ButtonVariant } from '@/lib/api/types'

const variantClasses: Record<ButtonVariant, string> = {
    primary: 'bg-orchid text-foreground hover:bg-orchid/90 active:bg-orchid-deep',
    jade: 'bg-jade text-background hover:bg-jade-soft active:bg-jade/90',
    outline: 'border border-line-strong bg-transparent text-foreground hover:bg-surface-raised active:bg-field',
    ghost: 'text-muted hover:bg-surface-raised hover:text-foreground active:bg-field',
    subtle: 'border border-line bg-surface-raised text-foreground hover:bg-field active:bg-surface-raised',
}

const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 gap-1.5 rounded-md px-3 text-[13px]',
    md: 'h-10 gap-2 rounded-md px-4 text-sm',
    lg: 'h-12 gap-2 rounded-lg px-5 text-[15px]',
    icon: 'h-10 w-10 rounded-md',
}

export function buttonClasses({ variant = 'primary', size = 'md', className}: {variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}){
    return cn('inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orchid-soft disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0', variantClasses[variant], sizeClasses[size], className)
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ className, variant = 'primary', size = 'md', loading = false, disabled, children, type = 'button', ...props }, ref){
    return (
    <button ref={ref} type={type} className={cn('inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orchid-soft disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0',variantClasses[variant], sizeClasses[size], className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
        {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
        {children}
    </button>
    )
})