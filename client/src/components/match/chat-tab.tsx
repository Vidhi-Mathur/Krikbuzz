'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { CircleAlert, MessagesSquare, Send, ShieldCheck } from 'lucide-react'
import { api } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { validateChatMessage } from '@/lib/validation'
import type { ChatMessage, Feedback } from '@/lib/api/types'
import { formatClock, initials } from '@/lib/format'
import { useAuth } from '@/hooks/use-auth'
import { useMatchChat } from '@/hooks/use-match-features'
import { useMatchRoom } from '@/hooks/use-match-room'
import { Button, buttonClasses } from '@/components/ui/button'
import { Card, EmptyState, ErrorPanel, Skeleton } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { CHAT_MAX_LENGTH } from '@/lib/constant'

const avatarTones = [
    'bg-violet/20 text-violet',
    'bg-jade/20 text-jade-soft',
    'bg-citrus/15 text-citrus',
    'bg-dust/35 text-foreground',
    'bg-orchid/25 text-orchid-soft',
]

function avatarTone(name: string){
    const sum = Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0)
    return avatarTones[sum % avatarTones.length]
}

export function ChatTab(){
    const { match } = useMatchRoom()
    const { user, status: authStatus } = useAuth()
    const { messages, error, isLoading, mutate, appendMessage } = useMatchChat(match?.id ?? '')
    const [draft, setDraft] = useState('')
    const [sending, setSending] = useState(false)
    const [feedback, setFeedback] = useState<Feedback | null>(null)
    const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)
    const [now, setNow] = useState(() => Date.now())
    const [rulesOpen, setRulesOpen] = useState(false)
    const scrollRef = useRef<HTMLDivElement>(null)
    const nearBottomRef = useRef(true)

    const cooldownRemaining = cooldownUntil === null ? 0 : Math.max(0, Math.ceil((cooldownUntil - now) / 1000))

    useEffect(() => {
        if(cooldownUntil === null) return
        const timer = window.setInterval(() => {
            const current = Date.now()
            setNow(current)
            if(current >= cooldownUntil){
                setCooldownUntil(null)
                setFeedback((existing) => (existing?.tone === 'rate'? null : existing))
            }
        }, 250)
        return () => window.clearInterval(timer)
    }, [cooldownUntil])

    const scrollToBottom = (smooth: boolean) => {
        const element = scrollRef.current
        if(!element) return
        element.scrollTo({ top: element.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
    }

    useEffect(() => {
        if(messages.length === 0) return
        if(nearBottomRef.current) scrollToBottom(messages.length > 1)
    }, [messages.length])

    if(!match) return null

    const chatHref = `/matches/${match.id}?tab=chat`
    const trimmed = draft.trim()
    const canSend = Boolean(user) && trimmed.length > 0 && trimmed.length <= CHAT_MAX_LENGTH && !sending && cooldownRemaining === 0

    const handleScroll = () => {
        const element = scrollRef.current
        if(!element) return
        nearBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 96
    } 

    const sendMessage = async () => {
        if(!canSend) return
        const validationError = validateChatMessage(draft)
        if(validationError){
            setFeedback({ tone: 'error', message: validationError })
            return
        }
        setSending(true)
        setFeedback(null)
        try {
            const message = await api.chat.send(match.id, trimmed)
            appendMessage(message)
            setDraft('')
            nearBottomRef.current = true
            window.requestAnimationFrame(() => scrollToBottom(true))
        } 
        catch(caught){
            if(isApiError(caught)){
                if(caught.status === 429 && caught.retryAfterMs){
                    setNow(Date.now())
                    setCooldownUntil(Date.now() + caught.retryAfterMs)
                    setFeedback({ tone: 'rate', message: caught.message })
                } 
                else if(caught.status === 422 || caught.code === 'moderation'){
                    setFeedback({ tone: 'moderation', message: caught.message })
                } 
                else {
                    setFeedback({ tone: 'error', message: caught.message })
                }
            } 
            else {
                setFeedback({ tone: 'error', message: 'Could not send your message. Please try again.' })
            }
        } 
        finally {
            setSending(false)
        }
    }

    const rulesDialog = (
        <Dialog open={rulesOpen} onClose={() => setRulesOpen(false)} title="Fan chat rules" description="A fast room needs a few lines to stay readable for everyone." size="sm" footer={
            <Button variant="subtle" size="md" onClick={() => setRulesOpen(false)}>
                Got it
            </Button>
        }>
            <ul className="list-disc space-y-2 pl-4 text-sm leading-relaxed text-muted">
                <li>Keep it about the cricket and respect every fan in the room.</li>
                <li>Links, spam and abusive messages are blocked by moderation.</li>
                <li>Messages are limited to {CHAT_MAX_LENGTH} characters.</li>
                <li>Up to 5 messages every 10 seconds per account keeps the room readable.</li>
            </ul>
        </Dialog>
    )

    return (
    <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
                <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
                    Fan chat
                </p>
                <h2 className="font-display mt-1 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
                    The Krikbuzz room
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-muted">
                    Back your team, call the big moments and keep it good-natured.
                </p>
            </div>
            <Button variant="subtle" size="sm" onClick={() => setRulesOpen(true)}>
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Chat rules
            </Button>
        </div>
        <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
                <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                    Match thread
                </p>
                <p className="text-xs text-subtle">
                    {isLoading? 'Loading messages…': `${messages.length} message${messages.length === 1 ? '' : 's'}`}
                </p>
            </div>
            <div ref={scrollRef} onScroll={handleScroll} tabIndex={0} role="log" aria-label="Fan chat messages" aria-live="polite" className="h-[min(54vh,480px)] overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
                {isLoading ? (
                    <div className="space-y-4" aria-hidden="true">
                        {[0, 1, 2, 3].map((row) => (
                            <div key={row} className={cn('flex gap-2.5', row % 2 === 1 && 'flex-row-reverse')}>
                                <Skeleton className="size-8 shrink-0 rounded-full" />
                                <div className="max-w-[70%] flex-1 space-y-1.5">
                                    <Skeleton className="h-3 w-24" />
                                    <Skeleton className="h-12 w-full rounded-lg" />
                                </div>
                            </div>
                        ))}
                      </div>
                ): error? (
                    <ErrorPanel title="Could not load the chat" message="The fan room is not responding right now." onRetry={() => void mutate()} />
                ): messages.length === 0? (
                    <EmptyState compact icon={MessagesSquare} title="The room is quiet" description="No messages yet. Be the first to back your team." />
                ) : (
                    <ol className="space-y-4">
                        {messages.map((message: ChatMessage) => {
                        const isOwn = Boolean(user && message.authorId === user.id)
                            return (
                                <li key={message.id} className={cn('flex gap-2.5', isOwn && 'flex-row-reverse')}>
                                    <span aria-hidden="true" className={cn(
                                    'font-display flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-xs font-bold', isOwn? 'bg-orchid/30 text-foreground': avatarTone(message.author))}>
                                        {initials(message.author)}
                                    </span>
                                    <div className={cn('min-w-0 max-w-[82%]', isOwn && 'text-right')}>
                                        <div className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs', isOwn && 'justify-end')}>
                                            <span className="font-medium text-foreground">
                                                {isOwn ? 'You' : message.author}
                                            </span>
                                            <time dateTime={message.createdAt} className="text-subtle">
                                                {formatClock(message.createdAt)}
                                            </time>
                                        </div>
                                        <p className={cn(
                                        'mt-1 inline-block rounded-lg px-3 py-2 text-left text-sm leading-relaxed wrap-break-word',
                                        isOwn? 'rounded-tr-sm bg-orchid text-foreground': 'rounded-tl-sm bg-surface-raised text-foreground')}>
                                            {message.body}
                                        </p>
                                    </div>
                                </li>
                            )
                        })}
                    </ol>
                )}
            </div>
            <div className="border-t border-line p-3 sm:p-4">
                {user? (
                    <form onSubmit={(event) => {
                        event.preventDefault()
                        void sendMessage()
                    }} noValidate>
                        {feedback && (feedback.tone !== 'rate' || cooldownRemaining > 0)? (
                            <div role={feedback.tone === 'error'? 'alert' : 'status'} className="mb-3 flex items-start gap-2 rounded-md border border-citrus/40 bg-citrus/10 px-3 py-2 text-[13px] leading-snug text-citrus">
                                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                <p>
                                    {feedback.tone === 'rate'? `Slow down - you can post again in ${cooldownRemaining}s.`: feedback.message}
                                </p>
                            </div>
                        ): null}
                        <label htmlFor="chat-message" className="sr-only">
                            Message
                        </label>
                        <div className="flex items-center gap-2">
                            <Input id="chat-message" value={draft} onChange={(event) => {
                                setDraft(event.target.value)
                                if(feedback && feedback.tone !== 'rate') setFeedback(null)
                            }} onKeyDown={(event) => {
                                if(event.key !== 'Enter') return
                                if(event.nativeEvent.isComposing || event.keyCode === 229) return
                                event.preventDefault()
                                void sendMessage()
                            }} maxLength={CHAT_MAX_LENGTH} placeholder={cooldownRemaining > 0? `You can post again in ${cooldownRemaining}s…`: 'Share your read on the match…'} aria-describedby="chat-counter" autoComplete="off" />
                            <Button type="submit" size="md" disabled={!canSend} loading={sending}>
                                <Send className="size-4" aria-hidden="true" />
                                <span className="hidden sm:inline">
                                    Send
                                </span>
                                <span className="sr-only sm:hidden">
                                    Send message
                                </span>
                            </Button>
                        </div>
                        <p id="chat-counter" className="font-numeric mt-2 text-xs text-subtle">
                            {draft.length}/{CHAT_MAX_LENGTH} characters · Enter to send
                        </p>
                    </form>
                ): authStatus === 'loading'? (
                    <Skeleton className="h-11 w-full" />
                ): (
                    <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                        <p className="text-sm text-muted">
                            Sign in to join the fan chat.
                        </p>
                        <div className="flex gap-2">
                            <Link href={`/login?next=${encodeURIComponent(chatHref)}`} className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                                Sign in
                            </Link>
                            <Link href={`/signup?next=${encodeURIComponent(chatHref)}`} className={buttonClasses({ variant: 'outline', size: 'sm' })}>
                                Create account
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </Card>
        {rulesDialog}
    </div>
    )
}