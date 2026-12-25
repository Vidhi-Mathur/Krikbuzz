import { normalizeBall, normalizeChatMessage, normalizeMatch, normalizePrediction } from './adapters'
import { api } from './client'
import { WS_BASE_URL } from './config'
import { BackendBallDto, BackendChatDto, BackendMatchDto, BackendPredictionDto, FeedEvent, MatchSocketHandle, MatchSocketHandlers } from './types'

function parseFeedEvent(matchId: string, raw: unknown): FeedEvent | null {
    if(!raw || typeof raw !== 'object') return null
    const message = raw as Record<string, unknown>
    const type =typeof message.type === 'string'? message.type: typeof message.event === 'string'? message.event: ''

    if(type === 'ball' && message.ball && typeof message.ball === 'object'){
        const ball = normalizeBall(message.ball as BackendBallDto)
        const match = message.match && typeof message.match === 'object'? normalizeMatch(message.match as BackendMatchDto): null
        return { type: 'ball', matchId, ball, match }
    }

    if(type === 'commentary' && typeof message.seq === 'number' && typeof message.content === 'string'){
        return {
            type: 'commentary',
            matchId,
            ballId: typeof message.ballId === 'string'? message.ballId: '',
            seq: message.seq,
            content: message.content,
        }
    }

    if((type === 'match_update' || type === 'match') && message.match && typeof message.match === 'object'){
        return {
            type: 'match_update',
            matchId,
            match: normalizeMatch(message.match as BackendMatchDto),
        }
    }

    if(type === 'chat' && message.message && typeof message.message === 'object'){
        return {
            type: 'chat',
            matchId,
            message: normalizeChatMessage(message.message as BackendChatDto, matchId),
        } 
    }

    if(type === 'over_scored' && typeof message.inningsNumber === 'number' && typeof message.overNumber === 'number' && typeof message.totalRuns === 'number'){
        return {
            type: 'over_scored',
            matchId,
            inningsNumber: message.inningsNumber,
            overNumber: message.overNumber,
            totalRuns: message.totalRuns,
        }
    }

    if(type === 'prediction' && message.prediction && typeof message.prediction === 'object'){
        return {
            type: 'prediction',
            matchId,
            prediction: normalizePrediction(message.prediction as BackendPredictionDto),
        }
    }
    return null
}   

/*  Opens the live match feed: `/ws?matchId=<id>&since=<seq>`. On reconnect the socket replays missed deliveries before the live stream resumes. */
export function openMatchSocket( matchId: string, since: number, handlers: MatchSocketHandlers ): MatchSocketHandle {
    let closed = false
    let socket: WebSocket | null = null
    let lastSeq = since
    let attempt = 0
    let hasConnected = false
    let retryTimer: ReturnType<typeof setTimeout> | null = null

    const wsBase = WS_BASE_URL || (typeof window !== 'undefined'? `${window.location.protocol === 'https:'? 'wss': 'ws'}://${window.location.host}`: '')

    const feedUrl = () => `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${Math.max(0, lastSeq)}`

    async function replayMissed(){
        try {
            const { balls } = await api.balls.list(matchId, lastSeq)
            const fresh = balls.filter((ball) => ball.seq > lastSeq)
            if(fresh.length === 0) return lastSeq = Math.max(lastSeq, ...fresh.map((ball) => ball.seq))
            handlers.onReplay?.(fresh)
        } 
        catch {
            // A failed replay does not block the socket attempt; the next reconnect retries it.
        }
    }

    function scheduleReconnect(){
        if(closed) return
        attempt += 1
        handlers.onStatus(attempt > 4? 'offline': 'reconnecting')
        const backoff = Math.min(15000, 1000 * 2 ** (attempt - 1))
        retryTimer = setTimeout(() => {
            retryTimer = null
            void connect()
        }, backoff + Math.random() * 400)
    }

    async function connect(){
        if(closed) return
        handlers.onStatus(hasConnected || attempt > 0? 'reconnecting': 'connecting')
        if(lastSeq > 0) await replayMissed()
        if(closed) return
        try {
            socket = new WebSocket(feedUrl())
        } 
        catch {
            scheduleReconnect()
            return
        }
        socket.onopen = () => {
            hasConnected = true
            attempt = 0
            handlers.onStatus('live')
        }
        socket.onmessage = (messageEvent) => {
            let parsed: unknown
            try {
                parsed = JSON.parse(String(messageEvent.data))
            } 
            catch {
                return
            }
            const event = parseFeedEvent(matchId, parsed)
            if(!event) return
            if(event.type === 'ball' && event.ball.seq > lastSeq) lastSeq = event.ball.seq
            handlers.onEvent(event)
        }   
        socket.onerror = () => {
        // The close handler that follows owns reconnection.
        }
        socket.onclose = () => {
            socket = null
            if(!closed) scheduleReconnect()
        }
    }

    const handleOnline = () => {
        if(closed) return
        if(retryTimer){
            clearTimeout(retryTimer)
            retryTimer = null
        }
        socket?.close()
        void connect()
    }
    const handleOffline = () => {
        if(!closed) handlers.onStatus('offline')
    }

    if(typeof window !== 'undefined'){
        window.addEventListener('online', handleOnline)
        window.addEventListener('offline', handleOffline)
    }

    void connect()

    return {
        close(){
            closed = true
            if(retryTimer) clearTimeout(retryTimer)
            if(typeof window !== 'undefined'){
                window.removeEventListener('online', handleOnline)
                window.removeEventListener('offline', handleOffline)
            }
            socket?.close()
            socket = null
            handlers.onStatus('idle')
        },
    }
}