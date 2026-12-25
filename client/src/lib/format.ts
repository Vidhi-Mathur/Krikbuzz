const clockFormatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', month: 'short' })
const longDayFormatter = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
})

export function formatClock(iso: string): string {
    return clockFormatter.format(new Date(iso))
}

export function formatShortDate(iso: string): string {
    return dayFormatter.format(new Date(iso))
}

export function formatLongDate(date: Date = new Date()): string {
    return longDayFormatter.format(date)
}

function startOfDay(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** "Today · 7:30 PM", "Tomorrow · 3:30 PM" or "Tue, 23 Dec · 7:30 PM". */
export function formatFixtureTime(iso: string, now: Date = new Date()): string {
    const date = new Date(iso)
    const dayDiff = Math.round((startOfDay(date) - startOfDay(now)) / 86400000)
    const clock = formatClock(iso)
    if(dayDiff === 0) return `Today · ${clock}`
    if(dayDiff === 1) return `Tomorrow · ${clock}`
    if(dayDiff === -1) return `Yesterday · ${clock}`
    return `${formatShortDate(iso)} · ${clock}`
}

/** "just now", "4m ago", "2h ago", then a short date. */
export function formatRelativeTime(iso: string, nowMs: number = Date.now()): string {
    const then = new Date(iso).getTime()
    const diffSeconds = Math.max(0, Math.round((nowMs - then) / 1000))
    if(diffSeconds < 45) return 'just now'
    const minutes = Math.round(diffSeconds / 60)
    if(minutes < 60) return `${minutes}m ago`
    const hours = Math.round(minutes / 60)
    if(hours < 24) return `${hours}h ago`
    return formatShortDate(iso)
}

/** Counts down a millisecond duration as "1h 04m", "12m", or "45s". */
export function formatCountdown(ms: number): string {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
    if(totalSeconds < 60) return `${totalSeconds}s`
    const minutes = Math.floor(totalSeconds / 60)
    if(minutes < 60) return `${minutes}m ${String(totalSeconds % 60).padStart(2, '0')}s`
    const hours = Math.floor(minutes / 60)
    return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`
}

export function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if(parts.length === 0) return '?'
    if(parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function formatPoints(points: number): string {
    return new Intl.NumberFormat('en-US').format(points)
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
    return `${count} ${count === 1 ? singular : plural}`
}

export function formatDecimal(value: number): string {
    return value.toFixed(2)
}
