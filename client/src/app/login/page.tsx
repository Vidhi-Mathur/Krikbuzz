import { Suspense } from 'react'
import type { Metadata } from 'next'
import { AuthLayout } from '@/components/auth/auth-layout'
import { LoginForm } from '@/components/auth/login-form'
import { sanitizeNextPath } from '@/lib/validation'

export const metadata: Metadata = {
    title: 'Sign in',
    description: 'Sign in to your Krikbuzz Live account to predict overs, track points and join the fan chat.',
}

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string | string[] }>}) {
    const { next } = await searchParams
    return <LoginForm nextPath={sanitizeNextPath(next)} />
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }>}){
    return (
    <AuthLayout>
        <Suspense fallback={null}>
            <LoginContent searchParams={searchParams} />
        </Suspense>
    </AuthLayout>
  )
}
