import { Suspense } from 'react'
import type { Metadata, Viewport } from 'next'
import { Barlow_Condensed, Inter } from 'next/font/google'
import './globals.css'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { Providers } from './providers'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-barlow-condensed',
  display: 'swap',
})

export const metadata: Metadata = {
    title: {
        default: 'Krikbuzz Live — Live cricket match centre',
        template: '%s · Krikbuzz Live',
    },
    description: 'Follow live cricket ball by ball, call the next over, climb the leaderboard and talk cricket with the Krikbuzz community.',
    applicationName: 'Krikbuzz Live',
    icons: {
        icon: [{ url: '/krikbuzz-mark.png', type: 'image/png' }],
        apple: '/krikbuzz-mark.png',
        },
    openGraph: {
        title: 'Krikbuzz Live',
        description: 'Live cricket match centre: ball-by-ball coverage, over predictions, leaderboard, fan chat and Ask Match.',
        siteName: 'Krikbuzz Live',
        type: 'website',
    },
    twitter: {
        card: 'summary',
        title: 'Krikbuzz Live',
        description: 'Live cricket match centre — every ball, every call, every roar.',
    },
}   

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    colorScheme: 'dark',
    themeColor: '#0B0B0E',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
    <html lang="en" className="bg-background">
        <body className={`${inter.variable} ${barlowCondensed.variable} min-h-dvh bg-background font-sans text-foreground antialiased`}>
        <Providers>
            <div className="flex min-h-dvh flex-col">
                <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-orchid focus:px-3 focus:py-2 focus:text-sm focus:text-foreground">
                    Skip to content
                </a>
                <Suspense fallback={
                    <header className="sticky top-0 z-40 h-14 border-b border-line bg-background/90 backdrop-blur-md" />
                    }>
                    <SiteHeader />
                </Suspense>
                <main id="main" className="flex-1">{children}</main>
                <SiteFooter />
            </div>
            </Providers>
        </body>
    </html>
    )
}
