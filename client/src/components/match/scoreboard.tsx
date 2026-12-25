import { MapPin } from 'lucide-react'
import type { InningsSummary, Match, OverSummary, Team } from '@/lib/api/types'
import { formatDecimal, formatFixtureTime } from '@/lib/format'
import { currentInnings, inningsForTeam, scoreText } from '@/lib/match'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { BallChip, LivePill, TeamMonogram } from './bits'

function TeamRow({ team, innings, isBatting, isLive }: {team: Team, innings: InningsSummary | null, isBatting: boolean, isLive: boolean }){
    return (
    <div className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0 sm:gap-4">
        <TeamMonogram team={team} size="lg" />
        <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 className="font-display text-lg leading-none font-bold tracking-wide text-foreground uppercase sm:text-xl">
                    {team.name}
                </h3>
                {isBatting && isLive? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wider text-jade-soft uppercase">
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-jade" />
                        Batting
                    </span>
                ): null}
            </div>
            <p className="mt-1.5 text-xs text-subtle">
                {innings? `${innings.oversLabel} overs${innings.target !== null ? ` · chasing ${innings.target}` : ''}`: 'Yet to bat'}
            </p>
        </div>
        {innings? (
            <div className="shrink-0 text-right">
                <p className="font-display font-numeric text-[2.5rem] leading-[0.85] font-extrabold tracking-tight text-foreground sm:text-5xl">
                    {scoreText(innings)}
                </p>
                <p className="mt-1.5 text-[10px] font-semibold tracking-[0.12em] text-subtle uppercase">
                    {innings.number === 1 ? '1st innings' : '2nd innings'}
                    {!isLive && innings.status === 'completed'? ' · final': ''}
                </p>
            </div>
        ): (
            <span aria-hidden="true" className="font-display shrink-0 text-3xl leading-none font-bold text-subtle">
                -
            </span>
        )}
    </div>
    )
}

export function ScoreboardHero({ match, actions, className }: { match: Match, actions?: React.ReactNode, className?: string }){
    const liveInnings = match.status === 'live'? currentInnings(match): null

    return (
        <Card as="article" className={cn('relative overflow-hidden border-line-strong bg-surface', className)}>
            <div aria-hidden="true" className="pitch-stripes pointer-events-none absolute inset-0 opacity-80" />
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full border border-dashed border-foreground/10 sm:size-80" />
            <div className="relative p-4 sm:p-6">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    {match.status === 'live'? (
                        <LivePill />
                    ): match.status === 'upcoming'? (
                        <Badge tone="violet">Upcoming</Badge>
                    ): (
                        <Badge tone="outline">Final</Badge>
                    )}
                    {match.league? (
                        <span className="font-display text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                            {match.league}
                        </span>
                    ): null}
                    {match.league && match.matchNumber? (
                        <span aria-hidden="true" className="text-subtle">
                          ·
                        </span>
                    ): null}
                    {match.matchNumber? (
                        <span className="font-display text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                            {match.matchNumber}
                        </span>
                    ): null}
                    {match.venue? (
                        <span className="ml-auto hidden items-center gap-1.5 text-xs text-subtle sm:inline-flex">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {match.city? `${match.venue}, ${match.city}`: match.venue}
                        </span>
                    ): null}
                </div>
                <div className="mt-4 divide-y divide-line">
                    {match.teams.map((team) => (
                        <TeamRow key={team.id} team={team} innings={inningsForTeam(match, team.id)} isBatting={Boolean(liveInnings && liveInnings.battingTeamId === team.id)} isLive={match.status === 'live'} />
                    ))}
                </div>
                <div className="mt-4 rounded-lg border border-line bg-surface-raised/80 px-3.5 py-3 sm:px-4">
                    {match.status === 'live' && liveInnings? (
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
                            <p className="font-display text-xl leading-tight font-bold tracking-wide text-foreground uppercase sm:text-2xl">
                                {match.statusText}
                            </p>
                            <dl className="flex items-center gap-4 text-xs">
                                <div>
                                    <dt className="text-[10px] font-semibold tracking-[0.12em] text-subtle uppercase">CRR</dt>
                                    <dd className="font-display font-numeric mt-0.5 text-lg leading-none font-bold text-foreground">
                                        {formatDecimal(liveInnings.runRate)}
                                    </dd>
                                </div>
                                {liveInnings.requiredRunRate !== null? (
                                    <div>
                                        <dt className="text-[10px] font-semibold tracking-[0.12em] text-subtle uppercase">RRR</dt>
                                        <dd className="font-display font-numeric mt-0.5 text-lg leading-none font-bold text-citrus">
                                            {formatDecimal(liveInnings.requiredRunRate)}
                                        </dd>
                                    </div>
                                ): null}
                                {liveInnings.target !== null? (
                                    <div>
                                        <dt className="text-[10px] font-semibold tracking-[0.12em] text-subtle uppercase">Target</dt>
                                        <dd className="font-display font-numeric mt-0.5 text-lg leading-none font-bold text-foreground">
                                            {liveInnings.target}
                                        </dd>
                                  </div>
                                ): null}
                            </dl>
                        </div>
                    ): match.status === 'completed'? (
                        <p className="font-display text-xl leading-tight font-bold tracking-wide text-foreground uppercase sm:text-2xl">
                            {match.resultText ?? 'Match completed'}
                        </p>
                    ): (
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <p className="text-sm text-muted">
                            First ball -{' '}
                            <span className="font-medium text-foreground">      
                                {formatFixtureTime(match.startTime)}
                            </span>
                        </p>
                        {match.toss? <p className="text-xs text-subtle">{match.toss}</p>: null}
                    </div>
                    )}
                </div>
                {actions? <div className="mt-4 flex flex-wrap gap-2">{actions}</div>: null}
            </div>
        </Card>
    )
}

export function LiveSnapshot({ innings, lastOver, className }: { innings: InningsSummary | null, lastOver: OverSummary | null, className?: string }){
    if(!innings) return null
    const isLive = innings.status === 'live'

    return (
        <Card className={cn('overflow-hidden', className)}>
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                    {isLive? 'Live snapshot': 'Final snapshot'}
                </p>
                {isLive? <LivePill />: <Badge tone="outline">Final</Badge>}
            </div>
            <div className="space-y-4 p-4">
                <div>
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">At the crease</p>
                    <ul className="mt-2 space-y-2.5">
                        {innings.atCrease.length > 0? (
                            innings.atCrease.map((batter) => (
                                <li key={batter.id} className="flex items-center justify-between gap-3">
                                    <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                                        <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', batter.onStrike? 'bg-jade': 'bg-line-strong')} />
                                        <span className="truncate">{batter.name}</span>
                                        {batter.onStrike? <span className="sr-only">(on strike)</span>: null}
                                    </span>
                                    <span className="font-display font-numeric shrink-0 text-base leading-none font-bold text-foreground">
                                        {batter.runs}
                                        <span className="font-medium text-muted"> ({batter.balls})</span>
                                    </span>
                                </li>
                            ))
                        ) : (
                        <li className="text-sm text-subtle">No batters at the crease.</li>
                        )}
                    </ul>
                </div>
                {innings.bowler? (
                    <div className="border-t border-line pt-3">
                        <p className="text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">Bowling</p>
                        <div className="mt-2 flex items-center justify-between gap-3">
                            <span className="truncate text-sm text-foreground">{innings.bowler.name}</span>
                            <span className="font-display font-numeric shrink-0 text-base leading-none font-bold text-foreground">
                                {innings.bowler.overs}-{innings.bowler.maidens}-{innings.bowler.runs}-{innings.bowler.wickets}
                            </span>
                        </div>
                    </div>
                ): null}
                {lastOver? (
                    <div className="border-t border-line pt-3">
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
                                {isLive && !lastOver.complete? `Over ${lastOver.over} · in progress`: `Over ${lastOver.over}`}
                            </p>
                            <p className="font-display font-numeric text-sm font-bold text-muted">
                                {lastOver.runs} run{lastOver.runs === 1? '' : 's'}
                                {lastOver.wickets > 0? ` · ${lastOver.wickets} wkt${lastOver.wickets === 1 ? '' : 's'}`: ''}
                            </p>
                        </div>
                        <div className="scrollbar-none mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
                            {lastOver.balls.map((ball) => (
                                <BallChip key={ball.seq} ball={ball} size="sm" />
                            ))}
                        </div>
                    </div>
                ): null}
            </div>
        </Card>
    )
}

export function MatchInfoCard({ match, className }: { match: Match; className?: string }) {
    const rows: Array<{ label: string; value: string }> = [...(match.format || match.league? [{ label: 'Format', value: [match.format, match.league].filter(Boolean).join(' · ') }]: []),
    ...(match.venue? [{ label: 'Venue', value: match.city ? `${match.venue}, ${match.city}` : match.venue }]: []),
    ...(match.toss? [{ label: 'Toss', value: match.toss }]: []),
    { label: 'Teams', value: `${match.teams[0].name} vs ${match.teams[1].name}` },
    { label: 'Status', value: match.status.toUpperCase() },
    { label: 'First ball', value: formatFixtureTime(match.startTime) }]

    return (
    <Card className={cn('overflow-hidden', className)}>
        <div className="border-b border-line px-4 py-3">
            <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                Match info
            </p>
        </div>
        <dl className="divide-y divide-line px-4">
            {rows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                    <dt className="shrink-0 text-subtle">{row.label}</dt>
                    <dd className="text-right text-foreground">
                        {row.value}
                    </dd>
                </div>
            ))}
        </dl>
    </Card>
    )
}