'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { enrichMatchWithBalls, withScoreAfter } from '@/lib/api/adapters'
import { api } from '@/lib/api/client'
import { openMatchSocket } from '@/lib/api/socket'
import type { BallEvent, BallsState, ChatMessage, FeedStatus, MatchRoomContextValue, Prediction } from '@/lib/api/types'
import { useAuth } from './use-auth'
import {useMatches } from './use-matches'
import { MATCHES_KEY } from '@/lib/constant'

function mergeBalls(current: BallsState | undefined, incoming: BallEvent[]): BallsState {
    const bySeq = new Map<number, BallEvent>()
    for(const ball of current?.balls ?? []) bySeq.set(ball.seq, ball)
    for(const ball of incoming) bySeq.set(ball.seq, ball)
    const balls = withScoreAfter(Array.from(bySeq.values()))
    return { 
        balls, 
        lastSeq: balls.reduce((max, ball) => Math.max(max, ball.seq), 0) 
    }
}   

const MatchRoomContext = createContext<MatchRoomContextValue | null>(null)

/* Owns the live state of one match: the match record (shared with the SWR matches cache), the ball timeline, the WebSocket feed, and the signed-in user's persisted predictions for this match. */
export function MatchRoomProvider({ matchId, children }: { matchId: string; children: React.ReactNode }){
    const { user } = useAuth()
    const { mutate: globalMutate } = useSWRConfig()
    const { matches, error: matchesError, isLoading: isMatchLoading, mutate: mutateMatches } = useMatches()

    const rawMatch = useMemo(() => matches.find((candidate) => candidate.id === matchId || candidate.slug === matchId) ?? null, [matches, matchId])
    const canonicalId = rawMatch?.id ?? matchId

    const { data: ballsData, error: ballsError, isLoading: isBallsLoading, mutate: mutateBalls } = useSWR<BallsState>(['balls', canonicalId], 
    () => api.balls.list(canonicalId, 0), {
        revalidateOnFocus: false,
        keepPreviousData: true,
    })

    const { data: serverPredictions, mutate: mutatePredictions } = useSWR<Prediction[]>(user ? ['predictions', canonicalId, user.id] : null,
    () => api.predictions.list(canonicalId),
    { revalidateOnFocus: false })

    const ballsDataRef = useRef(ballsData)
    ballsDataRef.current = ballsData

    const [feedStatus, setFeedStatus] = useState<FeedStatus>('idle')

    const registerPrediction = useCallback((prediction: Prediction) => {
        void mutatePredictions((current) => {
            const list = current ?? []
            const exists = list.some((item) => item.id === prediction.id)
            return exists? list.map((item) => (item.id === prediction.id ? prediction : item)): [...list, prediction]
            }, { revalidate: false })
        }, [mutatePredictions]
    )

    const matchIsLive = rawMatch?.status === 'live'

    useEffect(() => {
    if(!matchIsLive){
        setFeedStatus('idle')
        return
    }

    const since = ballsDataRef.current?.lastSeq ?? 0
    const socket = openMatchSocket(canonicalId, since, {
        onStatus: setFeedStatus,
        onReplay: (replayed) => {
            void mutateBalls((current) => mergeBalls(current, replayed), { revalidate: false })
        },
        onEvent: (event) => {
            if(event.type === 'ball'){
                void mutateBalls((current) => mergeBalls(current, [event.ball]), { revalidate: false })
                if(event.match){
                    const nextMatch = event.match
                    void mutateMatches((list) => list? list.map((item) => (item.id === canonicalId? nextMatch: item)): list, { revalidate: false 
                })}
                void mutatePredictions((current) => current? current.map((item) => item.inningsId === event.ball.inningsId && item.overNumber === event.ball.over && item.status === 'pending'? { ...item, status: 'locked' as const }: item): current,{ revalidate: false })
            } 
            else if(event.type === 'commentary'){
                void mutateBalls((current) => {
                    if(!current) return current
                    const updated = current.balls.map((ball) =>
                      ball.seq === event.seq ? { ...ball, text: event.content } : ball)
                    return { ...current, balls: updated }
                }, { revalidate: false })
            }     
            else if(event.type === 'chat'){
                const incoming = event.message
                void globalMutate<ChatMessage[]>(['chat', canonicalId], (current) => {
                    const list = current ?? []
                    if(list.some((item) => item.id === incoming.id)) return list
                    return [...list, incoming].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())}, { revalidate: false }
                )
            } 
            else if(event.type === 'over_scored'){
                void mutatePredictions()
                void globalMutate(['leaderboard', canonicalId, user?.id ?? 'guest'])
            } 
            else if(event.type === 'match_update'){
                const nextMatch = event.match
                void mutateMatches((list) => list ? list.map((item) => (item.id === canonicalId ? nextMatch : item)) : list, { revalidate: false })
                const firstInn = nextMatch.innings[0]
                if(nextMatch.innings.length === 1 && firstInn && firstInn.legalBalls === 0 && firstInn.runs === 0){
                    void mutateBalls({ balls: [], lastSeq: 0 }, { revalidate: false })
                    void mutatePredictions([], { revalidate: false })
                    void globalMutate(['leaderboard', canonicalId, user?.id ?? 'guest'])
                }
            }       
            else if(event.type === 'prediction'){
                const incoming = event.prediction
                void mutatePredictions((current) => {
                    if(!current || !current.some((item) => item.id === incoming.id)) return current
                    return current.map((item) => (item.id === incoming.id ? incoming : item))}, { revalidate: false }
                )
            }
        },
    })
    return () => socket.close()
    }, [canonicalId, matchIsLive, mutateBalls, mutateMatches, mutatePredictions, globalMutate, user?.id])

    const refresh = useCallback(() => {
        void globalMutate(MATCHES_KEY)
        void mutateBalls()
        if(user) void mutatePredictions()
    }, [globalMutate, mutateBalls, mutatePredictions, user])

    const balls = useMemo(() => ballsData?.balls ?? [], [ballsData])
    const match = useMemo(() => (rawMatch ? enrichMatchWithBalls(rawMatch, balls) : null), [rawMatch, balls])
    const notFound = !isMatchLoading && !matchesError && matches.length > 0 && !rawMatch

    const value = useMemo<MatchRoomContextValue>(() => ({ matchId: canonicalId, match, matches, matchesError, isMatchLoading, notFound, balls, ballsError, isBallsLoading: isBallsLoading && !ballsData, feedStatus, predictions: serverPredictions ?? [], registerPrediction, refresh }), [ canonicalId, match, matches, matchesError, isMatchLoading, notFound, balls, ballsError, isBallsLoading, ballsData, feedStatus, serverPredictions, registerPrediction, refresh]
    )

    return <MatchRoomContext.Provider value={value}>{children}</MatchRoomContext.Provider>
}

export function useMatchRoom(): MatchRoomContextValue {
    const context = useContext(MatchRoomContext)
    if(!context) throw new Error('useMatchRoom must be used inside <MatchRoomProvider>')
    return context
}
