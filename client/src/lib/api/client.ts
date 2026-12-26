import { normalizeBall, normalizeChatMessage, normalizeLeaderboard, normalizeMatch, normalizePrediction, withScoreAfter } from './adapters'
import { API_BASE_URL } from './config'
import { ApiError } from './errors'
import { askQuestionSchema, chatMessageSchema, predictionSchema } from '../validation'
import type { AskAnswer, AuthResponse, BackendBallDto, BackendChatDto, BackendMatchDto, BackendPredictionDto, BallEvent, ChatMessage, LeaderboardResponse, Match, Prediction, PredictionInput } from './types'

const AUTH_TOKEN_STORAGE_KEY = 'krikbuzz.auth.token'

let authToken: string | null = null

export function setAuthToken(token: string | null){
    authToken = token
    if(typeof window === 'undefined') return
    try {
        if(token){
            window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
        }
        else {
            window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
        }
    }
    catch {
        // Ignore storage errors (e.g. private browsing restrictions)
    }
}

export function getAuthToken(): string | null {
    if(authToken) return authToken
    if(typeof window === 'undefined') return null
    try {
        authToken = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
        return authToken
    }
    catch {
        return null
    }
}

async function safeJson(response: Response): Promise<unknown> {
    const text = await response.text()
    if(!text) return null
    try {
        return JSON.parse(text)
    } 
    catch {
        return null
    }
}

function defaultStatusMessage(status: number): string {
    if(status === 401) return 'Sign in to continue.'
    if(status === 403) return 'You do not have access to that.'
    if(status === 404) return 'We could not find what you were looking for.'
    if(status === 422) return 'Your message could not be posted.'
    if(status === 429) return 'Too many requests — slow down and try again shortly.'
    if(status >= 500) return 'The Krikbuzz service is having trouble. Please try again.'
    return 'Something went wrong. Please try again.'
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response
    const token = getAuthToken()
    const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(init.body? { 'Content-Type': 'application/json' }: {}),
        ...(token? { Authorization: `Bearer ${token}` }: {}),
        ...((init.headers as Record<string, string> | undefined)?? {}),
    }
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...init,
            credentials: 'include',
            headers
        })
    } 
    catch {
        throw new ApiError(0, 'Cannot reach the Krikbuzz API. Check your connection and try again.', {
            code: 'network_error',
        })
    }

    const payload = await safeJson(response)
    if(!response.ok){
        const body = (payload?? {}) as {
            message?: string
            error?: string
            code?: string
            retryAfterMs?: number
            fieldErrors?: Record<string, string>
        }
        const retryAfterHeader = response.headers.get('Retry-After')
        const retryAfterMs = typeof body.retryAfterMs === 'number'? body.retryAfterMs: retryAfterHeader? Number(retryAfterHeader) * 1000: undefined
        throw new ApiError(response.status, body.message || body.error || defaultStatusMessage(response.status), {
            code: body.code,
            retryAfterMs: Number.isFinite(retryAfterMs)? retryAfterMs: undefined,
            fieldErrors: body.fieldErrors,
        })
    }
    return payload as T
}

function unwrap(payload: unknown): unknown {
    if(payload && typeof payload === 'object' && 'data' in payload){
        const data = (payload as { data?: unknown }).data
        if(data !== undefined) return data
    }
    return payload
}

function normalizeAuth(payload: unknown): AuthResponse {
    const data = unwrap(payload) as Partial<AuthResponse> & { accessToken?: string }
    const token = data.token?? data.accessToken
    if(!data.user){
        throw new ApiError(500, 'The sign-in response was missing your account details.', { code: 'bad_response' })
    }
    return { user: data.user, token }
}

function normalizeMatchesPayload(payload: unknown): Match[] {
    const data = unwrap(payload)
    const rawList = Array.isArray(data)? (data as BackendMatchDto[]): data && typeof data === 'object' && Array.isArray((data as { matches?: unknown }).matches)? (data as { matches: BackendMatchDto[] }).matches: null
    if(!rawList){
      throw new ApiError(500, 'Could not read the match list from the API.', { code: 'bad_response' })
    }
    const statusOrder: Record<Match['status'], number> = { live: 0, upcoming: 1, completed: 2 }

    return rawList.map(normalizeMatch).sort((a, b) => statusOrder[a.status] - statusOrder[b.status])
}

function normalizeBallsPayload(payload: unknown): { balls: BallEvent[]; lastSeq: number } {
    const data = unwrap(payload)
    const rawBalls = Array.isArray(data)? (data as BackendBallDto[]): Array.isArray((data as { balls?: unknown })?.balls)? (data as { balls: BackendBallDto[] }).balls: []

    const balls = withScoreAfter(rawBalls.map(normalizeBall))
    const explicitLastSeq = (data as { lastSeq?: unknown })?.lastSeq
    const lastSeq = typeof explicitLastSeq === 'number'? explicitLastSeq: balls.reduce((max, ball) => Math.max(max, ball.seq?? 0), 0)
    return { balls, lastSeq }
}

function normalizeAskPayload(payload: unknown): AskAnswer {
    const data = unwrap(payload) as Partial<AskAnswer> & { message?: string }
    const answer = typeof data.answer === 'string' && data.answer.trim()? data.answer: data.message
    if(!answer){
        return {
            answer: 'The match assistant did not return an answer. Please try asking again.',
            available: false,
            disclaimer: 'No answer was returned by the service.',
            answeredAt: new Date().toISOString(),
        }
    }
    return {
        answer,
        available: data.available !== false,
        disclaimer: data.disclaimer?? null,
        answeredAt: data.answeredAt?? new Date().toISOString(),
    }
}

const matchPath = (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}`

export const api = {
    auth: {
        async signup(input: { name: string; email: string; password: string }): Promise<AuthResponse> {
            const result = normalizeAuth(await request('/api/auth/signup', { method: 'POST', body: JSON.stringify(input)}))
            setAuthToken(result.token?? null)
            return result
        },
        async login(input: { email: string; password: string }): Promise<AuthResponse> {
            const result = normalizeAuth(
            await request('/api/auth/login', { method: 'POST', body: JSON.stringify(input)}))
            setAuthToken(result.token?? null)
            return result
        },
        async restore(): Promise<AuthResponse | null> {
            const token = getAuthToken()
            if(!token) return null
            setAuthToken(token)
            try {
                const payload = await request('/api/auth/me')
                const data = unwrap(payload) as Partial<AuthResponse>
                if(!data.user){
                    setAuthToken(null)
                    return null
                }
                return { user: data.user, token }
            }
            catch(err){
                if(err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 404)){
                    setAuthToken(null)
                }
                return null
            }
        }
    },
    matches: {
        async list(): Promise<Match[]> {
            return normalizeMatchesPayload(await request('/api/matches'))
        },
    },
    balls: {
        async list(matchId: string, since = 0): Promise<{ balls: BallEvent[]; lastSeq: number }> {
            return normalizeBallsPayload(
                await request(`${matchPath(matchId)}/balls?since=${Math.max(0, since)}`),
            )
        },
    },
    predictions: {
        async list(matchId: string): Promise<Prediction[]> {
            if(!getAuthToken()) return []
            const payload = unwrap(await request(`${matchPath(matchId)}/predictions`)) as {
              predictions?: BackendPredictionDto[]
            }
            const list = Array.isArray(payload?.predictions)? payload.predictions: []
            return list.map(normalizePrediction)
        },
        async submit(matchId: string, input: PredictionInput): Promise<Prediction> {
            const parsed = predictionSchema.safeParse(input)
            if(!parsed.success){
                throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Invalid prediction.', { code: 'validation_error' })
            }
            const payload = unwrap(await request(`${matchPath(matchId)}/predictions`, { method: 'POST', body: JSON.stringify(parsed.data) })) as Partial<BackendPredictionDto> & { prediction?: BackendPredictionDto }
            const raw = payload.prediction?? (payload as BackendPredictionDto)
            if(!raw?.id){
                throw new ApiError(500, 'The prediction response was incomplete.', { code: 'bad_response' })
            }
            return normalizePrediction(raw)
        },
    },
    leaderboard: {
        async list(matchId: string, currentUserId?: string): Promise<LeaderboardResponse> {
        return normalizeLeaderboard(unwrap(await request(`${matchPath(matchId)}/leaderboard`)), currentUserId)
        },
    },
    chat: {
        async history(matchId: string): Promise<ChatMessage[]> {
            const payload = unwrap(await request(`${matchPath(matchId)}/chat`)) as { messages?: BackendChatDto[] }
        const list = Array.isArray(payload?.messages)? payload.messages: []
        return list.map((msg) => normalizeChatMessage(msg, matchId))
        }, 
        async send(matchId: string, body: string): Promise<ChatMessage> {
            const parsed = chatMessageSchema.safeParse({ text: body })
            if(!parsed.success){
                throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Invalid message.', { code: 'validation_error' })
            }
            const payload = unwrap(
            await request(`${matchPath(matchId)}/chat`, { method: 'POST', body: JSON.stringify(parsed.data)})) as { message?: BackendChatDto } | BackendChatDto | null
            const raw = payload && typeof payload === 'object' && 'message' in payload && payload.message? payload.message: (payload as BackendChatDto | null)
            if(!raw || typeof raw.id !== 'string'){
                throw new ApiError(500, 'The chat response was incomplete.', { code: 'bad_response' })
            }
        return normalizeChatMessage(raw, matchId)
        },
    },
    ask: {
        async ask(matchId: string, question: string): Promise<AskAnswer> {
            const parsed = askQuestionSchema.safeParse({ question })
            if(!parsed.success){
                throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Invalid question.', { code: 'validation_error' })
            }
            return normalizeAskPayload(await request(`${matchPath(matchId)}/ask`, { method: 'POST', body: JSON.stringify(parsed.data)}))
        },
    },
}