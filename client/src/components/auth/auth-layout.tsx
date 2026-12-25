'use client'
import { Logo } from '@/components/brand/logo'
import { LivePill, TeamMonogram } from '@/components/match/bits'
import { useMatches } from '@/hooks/use-matches'
import { inningsForTeam, scoreText } from '@/lib/match'

export function AuthLayout({ children }: { children: React.ReactNode }){
    const { matches } = useMatches()
    const liveMatch = matches.find((match) => match.status === 'live') ?? null
    return (
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:items-stretch lg:gap-12 lg:py-16">
            <div className="relative hidden min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-line-strong bg-surface p-8 lg:flex">
                <div aria-hidden="true" className="pitch-stripes pointer-events-none absolute inset-0 opacity-80" />
                <div aria-hidden="true" className="pointer-events-none absolute -top-28 -right-24 size-72 rounded-full border border-dashed border-foreground/10" />
                <div className="relative">
                    <Logo size="lg" withLink={false} />
                    <h2 className="font-display mt-9 text-5xl leading-[0.9] font-extrabold tracking-tight text-balance text-foreground uppercase xl:text-6xl">
                        Every ball.
                        <br />
                        Every call.
                        <br />
                        <span className="text-orchid-soft">Every roar.</span>
                    </h2>
                    <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-muted">
                        Join the Krikbuzz room to call the next over, climb the leaderboard and talk cricket while it happens.
                    </p>
                </div>
                <div className="relative mt-10">
                    {liveMatch? (
                        <div className="rounded-lg border border-line bg-surface-raised/80 p-4">
                            <div className="flex items-center justify-between gap-2">
                                <LivePill />
                                <span className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                                    {liveMatch.matchNumber}
                                </span>
                            </div>
                            <div className="mt-3.5 space-y-2.5">
                                {liveMatch.teams.map((team) => {
                                const innings = inningsForTeam(liveMatch, team.id)
                                return (
                                    <div key={team.id} className="flex items-center gap-2.5">
                                        <TeamMonogram team={team} size="sm" />
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                                            {team.name}
                                        </span>
                                        {innings? (
                                            <span className="font-display font-numeric shrink-0 text-lg leading-none font-bold text-foreground">
                                                {scoreText(innings)}
                                            </span>
                                        ): null}
                                    </div>
                                )})}
                            </div>
                            <p className="mt-3.5 border-t border-line pt-3 text-sm text-muted">
                                {liveMatch.statusText}
                            </p>
                        </div>
                        ):(
                        <p className="text-sm text-subtle">
                            Live scores, over predictions, the leaderboard and fan chat — all in one room.
                        </p>
                    )}
                </div>
            </div>
            <div className="min-w-0">{children}</div>
        </div>
    )
}