'use client'
import { RefreshCw, Wifi, WifiOff, type LucideIcon } from 'lucide-react'
import type { FeedStatus } from '@/lib/api/types'
import { cn } from '@/lib/utils'

const copy: Record<FeedStatus, { label: string; className: string; icon: LucideIcon; spin?: boolean }> = {
    idle: { label: 'Feed idle', className: 'text-subtle', icon: WifiOff },
    connecting: { label: 'Connecting…', className: 'text-muted', icon: RefreshCw, spin: true },
    live: { label: 'Live feed', className: 'text-jade-soft', icon: Wifi },
    reconnecting: { label: 'Reconnecting…', className: 'text-citrus', icon: RefreshCw, spin: true },
    offline: { label: 'Feed offline', className: 'text-citrus', icon: WifiOff },
}

export function FeedStatusChip({ status }: { status: FeedStatus }) {
    const detail = copy[status]
    const Icon = detail.icon
    return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', detail.className)} role="status" aria-live="polite">
            <Icon className={cn('size-3.5', detail.spin && 'animate-spin')} aria-hidden="true" />
            {detail.label}
        </span>
    )
}