import { AlertTriangle, RefreshCw, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

export function Card({ className, children, as: Tag = 'section',}: { className?: string; children: React.ReactNode; as?: 'section' | 'div' | 'article' | 'aside' }){
    return <Tag className={cn('rounded-lg border border-line bg-surface', className)}>{children}</Tag>
}

export function CardHeader({ eyebrow, title, description, action, className }: { eyebrow?: string; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }){
    return (
    <div className={cn('flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-5 sm:pt-5', className)}>
        <div className="min-w-0">
            {eyebrow? (
                <p className="font-display text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
                    {eyebrow}
                </p>
            ): null}
            <h2 className="mt-0.5 font-display text-xl leading-tight font-bold tracking-wide text-foreground uppercase">
                {title}
            </h2>
            {description?
                <p className="mt-1 text-sm leading-relaxed text-muted">         
                    {description}
                </p>
            : null}
        </div>
        {action? <div className="shrink-0">{action}</div> : null}
    </div>
    )
}

export function Skeleton({ className }: { className?: string }){
    return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-surface-raised', className)} />
}

export function ErrorPanel({ title = 'Something went wrong', message, onRetry, retryLabel = 'Try again', className }: { title?: string; message: string; onRetry?: () => void; retryLabel?: string; className?: string }){
    return (
    <div role="alert" className={cn('flex flex-col items-start gap-3 rounded-lg border border-orchid/40 bg-orchid/10 p-4 sm:flex-row sm:items-center sm:justify-between', className )}>
        <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orchid-soft" aria-hidden="true" />
            <div>
                <p className="text-sm font-semibold text-foreground">{title}</p>
                <p className="mt-0.5 text-sm text-muted">{message}</p>
            </div>
        </div>
        {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {retryLabel}
            </Button>
        ): null}
    </div>
    )
}

export function EmptyState({ icon: Icon, title, description, action, className, compact = false }: { icon: LucideIcon; title: string; description: string; action?: React.ReactNode; className?: string; compact?: boolean }){
    return (
    <div className={cn('flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface/60 px-5 text-center', compact? 'py-8': 'py-12', className)}>
        <span className="flex size-11 items-center justify-center rounded-lg border border-line bg-surface-raised text-muted">
            <Icon className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-3 font-display text-lg leading-none font-bold tracking-wide text-foreground uppercase">
            {title}
        </p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">        
            {description}
        </p>
        {action? <div className="mt-4">{action}</div>: null}
    </div>
    )
}