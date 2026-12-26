'use client'
import { useCallback, useRef, useState } from 'react'
import useSWR from 'swr'
import { api } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { validateAskQuestion } from '@/lib/validation'
import type { AskMessage, ChatMessage } from '@/lib/api/types'
import { useAuth } from './use-auth'

export function useLeaderboard(matchId: string | null) {
    const { user } = useAuth()
    const { data, error, isLoading, isValidating, mutate } = useSWR(matchId? ['leaderboard', matchId, user?.id ?? 'guest']: null, 
    () => api.leaderboard.list(matchId as string, user?.id),{
        refreshInterval: 12000,
        revalidateOnFocus: true,
    })

    return {
        entries: data?.entries ?? [],
        updatedAt: data?.updatedAt ?? null,
        error,
        isLoading: isLoading && !data,
        isValidating,
        mutate,
    }
}

export function useMatchChat(matchId: string){
    const { data, error, isLoading, mutate } = useSWR<ChatMessage[]>(matchId? ['chat', matchId]: null,
    () => api.chat.history(matchId), {
        revalidateOnFocus: true,
        revalidateOnReconnect: true,
    })

    const appendMessage = useCallback((message: ChatMessage) => {
        void mutate((current) => {
            const list = current ?? []
            if(list.some((item) => item.id === message.id)) return list
            return [...list, message].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())}, { revalidate: false })
        }, [mutate],
    )

    return {
        messages: data ?? [],
        error,
        isLoading: isLoading && !data,
        mutate,
        appendMessage,
    }
}

export function useAskMatch(matchId: string) {
    const [messages, setMessages] = useState<AskMessage[]>([])
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [lastQuestion, setLastQuestion] = useState<string | null>(null)
    const inFlight = useRef(false)
    const counter = useRef(0)

    const nextId = (prefix: string) => {
        counter.current += 1
        return `${prefix}-${Date.now()}-${counter.current}`
    }

    const requestAnswer = useCallback(
        async(question: string) => {
            if(inFlight.current) return
            inFlight.current = true
            setPending(true)
            setError(null)
            try {
                const answer = await api.ask.ask(matchId, question)
                setMessages((current) => [
                    ...current, {
                    id: nextId('assistant'),
                    role: 'assistant',
                    content: answer.answer,
                    createdAt: answer.answeredAt,
                    available: answer.available,
                    disclaimer: answer.disclaimer,
                }])
            } 
            catch(err){
                setError(errorMessage(err))
            } 
            finally {
                inFlight.current = false
                setPending(false)
            }
        }, [matchId]
    )

    const ask = useCallback(
        async(raw: string) => {
            if(inFlight.current) return
            const validationError = validateAskQuestion(raw)
            if(validationError){
                setError(validationError)
                return
            }
            const question = raw.trim()
            setLastQuestion(question)
            setError(null)
            setMessages((current) => [
                ...current, {
                id: nextId('user'),
                role: 'user',
                content: question,
                createdAt: new Date().toISOString(),
            }])
        await requestAnswer(question)
        }, [requestAnswer]
    )

    const retry = useCallback(() => {
        if(lastQuestion) void requestAnswer(lastQuestion)
    }, [lastQuestion, requestAnswer])
    return { messages, pending, error, ask, retry }
}   