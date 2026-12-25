import { SWRConfig } from 'swr'
import { AuthProvider } from '@/hooks/use-auth'

export function Providers({ children }: { children: React.ReactNode }){
    return (
        <SWRConfig value={{ revalidateOnFocus: true, shouldRetryOnError: false, dedupingInterval: 2000 }}>
            <AuthProvider>{children}</AuthProvider>
        </SWRConfig>
    )
}
