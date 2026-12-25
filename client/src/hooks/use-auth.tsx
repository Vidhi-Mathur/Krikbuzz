'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setAuthToken } from '@/lib/api/client'
import type { AuthContextValue, AuthStatus, User } from '@/lib/api/types'

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }){
    const [user, setUser] = useState<User | null>(null)
    const [status, setStatus] = useState<AuthStatus>('loading')

    useEffect(() => {
        let cancelled = false
        api.auth.restore().then((restored) => {
            if(cancelled) return
            if(restored?.user) {
                setUser(restored.user)
                setStatus('authenticated')
            } 
            else {
                setUser(null)
                setStatus('guest')
            }
        }).catch(() => {
            if(cancelled) return
            setUser(null)
            setStatus('guest')
        })
        return () => {
            cancelled = true
        }
    }, [])

    const login = useCallback(async (input: { email: string; password: string }) => {
        const result = await api.auth.login(input)
        setUser(result.user)
        setStatus('authenticated')
        return result.user
    }, [])

    const signup = useCallback(async (input: { name: string; email: string; password: string }) => {
        const result = await api.auth.signup(input)
        setUser(result.user)
        setStatus('authenticated')
        return result.user
    }, [])

    const logout = useCallback(() => {
        setAuthToken(null)
        setUser(null)
        setStatus('guest')
    }, [])

    const value = useMemo<AuthContextValue>(() => ({ user, status, login, signup, logout }), [user, status, login, signup, logout],
    )

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}   

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext)
    if(!context) throw new Error('useAuth must be used inside <AuthProvider>')
    return context
}
