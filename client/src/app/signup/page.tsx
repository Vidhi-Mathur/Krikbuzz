import { Suspense } from 'react'
import type { Metadata } from 'next'
import { AuthLayout } from '@/components/auth/auth-layout'
import { SignupForm } from '@/components/auth/signup-form'
import { sanitizeNextPath } from '@/lib/validation'

export const metadata: Metadata = {
    title: 'Create account',
    description: 'Create a Krikbuzz Live account to call the next over, climb the leaderboard and join the fan chat.',
}

async function SignupContent({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }){
    const { next } = await searchParams
    return <SignupForm nextPath={sanitizeNextPath(next)} />
}

export default function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }>}){
    return (
    <AuthLayout>
        <Suspense fallback={null}>
            <SignupContent searchParams={searchParams} />
        </Suspense>
    </AuthLayout>
    )
}
