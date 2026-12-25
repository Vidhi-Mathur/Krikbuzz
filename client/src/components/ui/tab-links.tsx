'use client'
import { useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { TabLinkItem } from '@/lib/api/types'

export function TabLinks({ items, label, className,
}: { items: TabLinkItem[]; label: string; className?: string }){
    const router = useRouter()
    const linkRefs = useRef<Array<HTMLAnchorElement | null>>([])

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const navigationKeys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
        if(!navigationKeys.includes(event.key)) return
        const currentIndex = items.findIndex((item) => item.active)
        if(currentIndex === -1) return

        let nextIndex = currentIndex
        if(event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % items.length
        if(event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + items.length) % items.length
        if(event.key === 'Home') nextIndex = 0
        if(event.key === 'End') nextIndex = items.length - 1
        if(nextIndex === currentIndex) return

        event.preventDefault()
        const nextItem = items[nextIndex]
        router.push(nextItem.href, { scroll: false })
        linkRefs.current[nextIndex]?.focus()
    }

    return (
    <div role="tablist" aria-label={label} onKeyDown={handleKeyDown} className={cn('scrollbar-none flex items-center gap-0.5 overflow-x-auto', className)}>
        {items.map((item, index) => {
            const Icon = item.icon
            return (
            <Link key={item.label} ref={(node) => { linkRefs.current[index] = node }} href={item.href} scroll={false} role="tab" aria-selected={item.active} className={cn('relative inline-flex shrink-0 items-center gap-1.5 px-2.5 py-3 font-display text-[15px] font-semibold tracking-wide uppercase transition-colors sm:px-3', item.active ? 'text-foreground' : 'text-muted hover:text-foreground')}>
                {Icon? <Icon className="size-4" aria-hidden="true" />: null}
                {item.label}
                <span aria-hidden="true" className={cn('absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-orchid transition-opacity', item.active ? 'opacity-100' : 'opacity-0')} />
            </Link>
        )})}
    </div>
    )
}