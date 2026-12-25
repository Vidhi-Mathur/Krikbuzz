import { BadgeTone } from '@/lib/api/types'
import { cn } from '@/lib/utils'

const toneClasses: Record<BadgeTone, string> = {
    neutral: 'bg-field text-muted',
    orchid: 'bg-orchid/20 text-orchid-soft',
    jade: 'bg-jade/15 text-jade-soft',
    violet: 'bg-violet/15 text-violet',
    citrus: 'bg-citrus/15 text-citrus',
    dust: 'bg-dust/25 text-foreground',
    outline: 'border border-line-strong text-muted',
}

export function Badge({ tone = 'neutral', className, children }: {tone?: BadgeTone; className?: string; children: React.ReactNode }){
    return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-wide uppercase', toneClasses[tone], className)}>
        {children}
    </span>
    )
}