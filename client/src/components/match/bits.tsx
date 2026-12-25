import type { BallEvent, OutcomeKind, Team, TeamColorKey } from '@/lib/api/types'
import { cn } from '@/lib/utils'

const teamColorClasses: Record<TeamColorKey, string> = {
    orchid: 'bg-orchid text-foreground',
    jade: 'bg-jade text-background',
    violet: 'bg-violet text-background',
    dust: 'bg-dust text-foreground',
    citrus: 'bg-citrus text-background',
}

const monogramSizes = {
    sm: 'size-8 rounded-[6px] text-[13px]',
    md: 'size-10 rounded-[8px] text-base',
    lg: 'size-12 rounded-[10px] text-xl',
    xl: 'size-16 rounded-[12px] text-3xl',
} as const

const ballStyles: Record<OutcomeKind, string> = {
    dot: 'border border-line-strong bg-transparent text-muted',
    runs: 'bg-field text-foreground',
    four: 'border border-citrus bg-citrus/10 text-citrus',
    six: 'border border-citrus bg-citrus text-background',
    wicket: 'bg-orchid text-foreground',
    wide: 'border border-violet/60 bg-violet/10 text-violet',
    noball: 'border border-violet/60 bg-violet/10 text-violet',
    bye: 'border border-violet/60 bg-violet/10 text-violet',
    legbye: 'border border-violet/60 bg-violet/10 text-violet',
}

const ballSizes = {
    sm: 'size-7 rounded-[6px] text-xs',
    md: 'size-9 rounded-[8px] text-sm',
    lg: 'size-11 rounded-[10px] text-lg',
} as const

const outcomeLabels: Record<OutcomeKind, string> = {
    dot: 'dot ball',
    runs: 'runs',
    four: 'boundary four',
    six: 'six',
    wicket: 'wicket',
    wide: 'wide',
    noball: 'no ball',
    bye: 'bye',
    legbye: 'leg bye',
}

export function LivePill({ className }: { className?: string }) {
    return (
        <span className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-jade/40 bg-jade/10 px-2 py-0.5 font-display text-xs leading-4 font-bold tracking-[0.14em] text-jade-soft uppercase', className )}>
            <span aria-hidden="true" className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-live-ping rounded-full bg-jade" />
                <span className="relative inline-flex size-1.5 rounded-full bg-jade" />
            </span>
            Live
        </span>
    )
}

export function TeamMonogram({ team, size = 'md', className }: { team: Team, size?: keyof typeof monogramSizes, className?: string}){
    return (
        <span aria-hidden="true" className={cn(
        'inline-flex shrink-0 items-center justify-center font-display font-extrabold tracking-wide', monogramSizes[size], teamColorClasses[team.colorKey], className)}>
            {team.shortName}
        </span>
    )
}

export function BallChip({ball, size = 'md', className }: { ball: Pick<BallEvent, 'label' | 'outcome'>, size?: keyof typeof ballSizes, className?: string }){
    return (
        <span title={outcomeLabels[ball.outcome]} className={cn(
        'inline-flex shrink-0 items-center justify-center font-display leading-none font-bold', ballSizes[size], ballStyles[ball.outcome], className)}>
            {ball.label}
        </span>
    )
}