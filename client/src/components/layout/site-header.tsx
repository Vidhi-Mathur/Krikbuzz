'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, LogIn, LogOut, Radio, Target, Trophy } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { buttonClasses } from '@/components/ui/button'
import { Dropdown } from '@/components/ui/dropdown'
import { useAuth } from '@/hooks/use-auth'
import { useMatches } from '@/hooks/use-matches'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DropdownItem } from '@/lib/api/types'

export function SiteHeader(){
    const pathname = usePathname()
    const router = useRouter()
    const { user, status, logout } = useAuth()
    const { matches } = useMatches()
    const liveMatch = matches.find((match) => match.status === 'live')

    const navLinks = [
        { 
        href: '/', label: 'Match Centre', active: pathname === '/' 
        }, 
        ...(liveMatch? [{
                href: `/matches/${liveMatch.id}`,
                label: 'Live match',
                active: pathname === `/matches/${liveMatch.id}`,
            },{
                href: `/matches/${liveMatch.id}?tab=leaderboard`,
                label: 'Leaderboard',
                active: false,
            }, { 
                href: `/matches/${liveMatch.id}?tab=chat`, label: 'Fan chat', active: false 
        }]: [])
    ]

    const accountItems: DropdownItem[] = user? [{
        id: 'account',
        label: (
            <span className="block min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">
                    {user.name}
                </span>
                <span className="mt-0.5 block truncate text-xs text-subtle">    
                    {user.email}
                </span>
            </span>
        )}, { 
            id: 'home', 
            label: 'Match Centre', 
            icon: Radio, 
            onSelect: () => router.push('/') 
        }, ...(liveMatch? [{
                id: 'predict',
                label: 'Predict next over',
                icon: Target,
                onSelect: () => router.push(`/matches/${liveMatch.id}?tab=predict`),
            }, {
                id: 'leaderboard',
                label: 'Leaderboard',
                icon: Trophy,
                onSelect: () => router.push(`/matches/${liveMatch.id}?tab=leaderboard`),
            }]: []), {
                id: 'logout',
                label: 'Sign out',
                icon: LogOut,
                tone: 'danger',
                separatorBefore: true,
                onSelect: () => {
                  logout()
                  router.push('/')
                }}]: []

    return (
        <header className="sticky top-0 z-40 border-b border-line bg-background/90 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-5">
                    <Logo size="md" priority />
                    <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
                        {navLinks.map((link) => (
                            <Link key={link.href} href={link.href} aria-current={link.active ? 'page' : undefined} className={cn('rounded-md px-3 py-2 text-sm font-medium transition-colors', link.active? 'bg-surface-raised text-foreground': 'text-muted hover:bg-surface-raised hover:text-foreground')}>
                                {link.label}
                            </Link>
                        ))}
                    </nav>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                {status === 'loading'? (
                    <span aria-hidden="true" className="size-9 animate-pulse rounded-full bg-surface-raised" />
                ): user? (
                    <Dropdown align="end" menuLabel="Account menu" items={accountItems} trigger={(triggerProps) => ( 
                        <button {...triggerProps} type="button" aria-label={`Account menu for ${user.name}`} className="inline-flex h-10 items-center gap-2 rounded-md px-1.5 text-sm text-foreground transition-colors hover:bg-surface-raised sm:pr-2.5">
                            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full border border-orchid/70 bg-orchid/30 font-display text-sm font-bold text-foreground">
                                {initials(user.name)}
                            </span>
                            <span className="hidden max-w-28 truncate font-medium sm:inline">
                                {user.name.split(' ')[0]}
                            </span>
                            <ChevronDown className="size-4 text-muted" aria-hidden="true" />
                        </button>
                    )}/>
                ) : (
                    <>
                    <Link href="/login" className={buttonClasses({ variant: 'ghost', size: 'sm', className: 'h-9 px-2.5' })}>
                        <LogIn className="size-4" aria-hidden="true" />
                    Sign in
                    </Link>
                    <Link href="/signup" className={buttonClasses({ variant: 'primary', size: 'sm', className: 'h-9 px-3' })}>
                        Join
                    </Link>
                    </>
                )}
                </div>
            </div>
        </header>
    )
}