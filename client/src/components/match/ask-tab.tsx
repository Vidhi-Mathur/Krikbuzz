'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Info, Sparkles } from 'lucide-react'
import type { AskMessage } from '@/lib/api/types'
import { formatClock } from '@/lib/format'
import { useAskMatch } from '@/hooks/use-match-features'
import { useMatchRoom } from '@/hooks/use-match-room'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, ErrorPanel } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { SUGGESTIONS } from '@/lib/constant'

function UserBubble({ message }: { message: AskMessage }){
    return (
    <li className="flex justify-end gap-2.5">
        <div className="max-w-[85%] text-right">
            <div className="flex items-baseline justify-end gap-2 text-xs">
                <span className="font-medium text-foreground">You</span>
                <time dateTime={message.createdAt} className="text-subtle">
                    {formatClock(message.createdAt)}
                </time>
          </div>
            <p className="mt-1 inline-block rounded-lg rounded-tr-sm bg-orchid px-3.5 py-2.5 text-left text-sm leading-relaxed wrap-break-word text-foreground">
                {message.content}
            </p>
        </div>
    </li>
    )
}

function AssistantBubble({ message }: { message: AskMessage }){
    return (
    <li className="flex gap-2.5">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-line bg-violet/15 text-violet">
            <Sparkles className="size-4" />
        </span>
        <div className="min-w-0 max-w-[88%]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="font-medium text-foreground">
                    Match assistant
                </span>
                {message.available === false? 
                    <Badge tone="citrus">No verified data</Badge> 
                : null}
                <time dateTime={message.createdAt} className="text-subtle">
                    {formatClock(message.createdAt)}
                </time>
            </div>
            <div className="mt-1 rounded-lg rounded-tl-sm border border-line bg-surface-raised px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                <p>{message.content}</p>
                {message.available === false && message.disclaimer? (
                    <p className="mt-2 border-t border-line pt-2 text-xs leading-relaxed text-subtle">
                        {message.disclaimer}
                    </p>
                ): null}
            </div>
        </div>
    </li>
    )
}

export function AskTab(){
    const { match } = useMatchRoom()
    const { messages, pending, error, ask, retry } = useAskMatch(match?.id ?? '')
    const [question, setQuestion] = useState('')
    const scrollRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const element = scrollRef.current
        if(!element) return
        element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' })
    }, [messages.length, pending, error])

    if(!match) return null

    const suggestions = SUGGESTIONS[match.status]
    const trimmed = question.trim()
    const canSend = trimmed.length > 0 && !pending

    const submit = () => {
        if(!canSend) return
        const next = trimmed
        setQuestion('')
        void ask(next)
    }

    return (
        <div className="mx-auto max-w-3xl">
            <div className="mb-5">
                <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
                    Ask Match
                </p>
                <h2 className="font-display mt-1 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
                    Ask the match
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-muted">
                    Ask about the score, the equation, the players - answers are grounded in what this match feed actually knows.
                </p>
            </div>
            <Card className="overflow-hidden">
                <div className="flex items-start gap-2.5 border-b border-line bg-surface-raised/60 px-4 py-3 sm:px-5">
                    <Info className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden="true" />
                    <p className="text-[13px] leading-relaxed text-muted">
                      Answers come only from available match data. If something is not available, the assistant says so instead of inventing match facts.
                    </p>
                </div>
                <div ref={scrollRef} className="flex min-h-0 max-h-[min(52vh,460px)] flex-col overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
                    {messages.length === 0 && !pending && !error? (
                        <div className="m-auto flex max-w-lg flex-col items-center py-6 text-center">
                            <span className="flex size-12 items-center justify-center rounded-xl bg-violet/15 text-violet">
                                <Sparkles className="size-5" aria-hidden="true" />
                            </span>
                            <h3 className="font-display mt-3.5 text-xl leading-none font-bold tracking-wide text-foreground uppercase">
                                Ask the match anything
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-muted">
                                Start with one of these, or type your own question about this match.
                            </p>
                            <div className="mt-4 flex flex-wrap justify-center gap-2">
                                {suggestions.map((suggestion) => (
                                    <button key={suggestion} type="button" onClick={() => void ask(suggestion)} className="rounded-full border border-line bg-surface-raised px-3.5 py-1.5 text-[13px] text-foreground transition-colors hover:border-line-strong hover:bg-field">
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ): (
                        <ol className="space-y-4" aria-live="polite">
                            {messages.map((message) => message.role === 'user'? (
                                <UserBubble key={message.id} message={message} />
                            ): (
                                <AssistantBubble key={message.id} message={message} />
                            ))}
                            {pending? (
                                <li className="flex gap-2.5">
                                    <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-line bg-violet/15 text-violet">
                                        <Sparkles className="size-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-foreground">Match assistant</p>
                                        <div className="mt-1 inline-flex items-center gap-1 rounded-lg rounded-tl-sm border border-line bg-surface-raised px-4 py-3">
                                            {[0, 1, 2].map((dot) => (
                                                <span key={dot} aria-hidden="true" className="animate-typing size-1.5 rounded-full bg-muted" style={{ animationDelay: `${dot * 160}ms` }} />
                                            ))}
                                        </div>
                                        <span role="status" className="sr-only">
                                            Match assistant is thinking…
                                        </span>
                                    </div>
                                </li>
                            ): null}
                        </ol>
                    )}
                </div>
                <div className="border-t border-line p-3 sm:p-4">
                    {error? (
                        <ErrorPanel className="mb-3" title="The match assistant did not answer" message={error} onRetry={retry} retryLabel="Retry question"/>
                    ): null}
                    {messages.length > 0 && !pending? (
                        <div className="scrollbar-none -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-0.5">
                            {suggestions.map((suggestion) => (
                                <button key={suggestion} type="button" onClick={() => void ask(suggestion)} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-foreground">
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    ): null}
                    <form onSubmit={(event) => {
                        event.preventDefault()
                        submit()
                    }} noValidate>
                        <label htmlFor="ask-question" className="sr-only">
                            Question for the match assistant
                        </label>
                        <div className="flex items-center gap-2">
                            <Input id="ask-question" value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => {
                                if(event.key !== 'Enter') return
                                if(event.nativeEvent.isComposing || event.keyCode === 229) return
                                event.preventDefault()
                                submit()
                            }}
                            maxLength={400}
                            placeholder="Ask about the score, equation, bowlers…"
                            autoComplete="off" />
                            <Button type="submit" size="md" disabled={!canSend} loading={pending}>
                                <ArrowUp className="size-4" aria-hidden="true" />
                                <span className="hidden sm:inline">Ask</span>
                                <span className="sr-only sm:hidden">Ask question</span>
                            </Button>
                        </div>
                        <p className={cn('mt-2 text-xs text-subtle')}>
                            Enter to send · answers use this match&apos;s live feed only
                        </p>
                    </form>
                </div>
            </Card>
        </div>
    )
}