import { Suspense } from 'react'
import type { Metadata } from 'next'
import { MatchRoom, MatchRoomFallback } from '@/components/match/match-room'
import { parseMatchTab } from '@/components/match/match-tabs'

export const metadata: Metadata = {
    title: 'Match centre',
    description: 'Live score, ball-by-ball commentary, over predictions, leaderboard, fan chat and Ask Match for this fixture.',
}

async function MatchPageContent({ params, searchParams }: {params: Promise<{ id: string }>, searchParams: Promise<{ tab?: string | string[] }> }){
    const { id } = await params
    const { tab } = await searchParams
    return <MatchRoom matchId={id} initialTab={parseMatchTab(tab)} />
}

export default function MatchPage({ params, searchParams }: { params: Promise<{ id: string }>, searchParams: Promise<{ tab?: string | string[] }>
}){
    return (
        <Suspense fallback={<MatchRoomFallback />}>
            <MatchPageContent params={params} searchParams={searchParams} />
        </Suspense>
  )
}
