'use client'
import useSWR from 'swr'
import { api } from '@/lib/api/client'
import { MATCHES_KEY } from '@/lib/constant'

export function useMatches() {
    const { data, error, isLoading, isValidating, mutate } = useSWR(MATCHES_KEY, () => api.matches.list(), { 
        refreshInterval: 30000,
        revalidateOnFocus: true,
        keepPreviousData: true,
    })
    return { matches: data ?? [], error, isLoading: isLoading && !data, isValidating, mutate }
}