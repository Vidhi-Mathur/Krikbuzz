'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DropdownItem, TriggerProps } from '@/lib/api/types'

export function Dropdown({ items, trigger, menuLabel, align = 'end', className, menuClassName }: { items: DropdownItem[]; trigger: (props: TriggerProps) => React.ReactNode; menuLabel: string; align?: 'start' | 'end'; className?: string; menuClassName?: string }){
    const [open, setOpen] = useState(false)
    const [activeIndex, setActiveIndex] = useState(-1)
    const rootRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
    const menuId = useId()

    const actionable = items.reduce<number[]>((indexes, item, index) => {
        if(item.onSelect) indexes.push(index)
        return indexes
    }, [])

    const openMenu = (edge: 'first' | 'last') => {
        setOpen(true)
        if(actionable.length === 0){
            setActiveIndex(-1)
            return
        }
        setActiveIndex(edge === 'first' ? actionable[0] : actionable[actionable.length - 1])
    }

    const closeMenu = (restoreFocus: boolean) => {
        setOpen(false)
        setActiveIndex(-1)
        if(restoreFocus) buttonRef.current?.focus()
    }

    useEffect(() => {
        if(!open) return
        const onPointerDown = (event: PointerEvent) => {
            if(!rootRef.current?.contains(event.target as Node)){
                setOpen(false)
                setActiveIndex(-1)
            }
        }
        document.addEventListener('pointerdown', onPointerDown)
        return () => document.removeEventListener('pointerdown', onPointerDown)
    }, [open])

    useEffect(() => {
        if(!open || activeIndex < 0) return
        itemRefs.current[activeIndex]?.focus()
    }, [open, activeIndex])

    const moveActive = (direction: 1 | -1) => {
        if(actionable.length === 0) return
        const currentPosition = actionable.indexOf(activeIndex)
        const nextPosition = currentPosition === -1? direction === 1? 0: actionable.length - 1: (currentPosition + direction + actionable.length) % actionable.length
        setActiveIndex(actionable[nextPosition])
    } 

    const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
        if(event.key === 'ArrowDown'){
            event.preventDefault()
            openMenu('first')
        } 
        else if(event.key === 'ArrowUp'){
            event.preventDefault()
            openMenu('last')
        }
    }

    const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if(event.key === 'ArrowDown'){
          event.preventDefault()
          moveActive(1)
        } 
        else if(event.key === 'ArrowUp'){
          event.preventDefault()
          moveActive(-1)
        } 
        else if(event.key === 'Home'){
          event.preventDefault()
          if(actionable.length > 0) setActiveIndex(actionable[0])
        } 
        else if(event.key === 'End'){
          event.preventDefault()
          if(actionable.length > 0) setActiveIndex(actionable[actionable.length - 1])
        } 
        else if(event.key === 'Escape'){
          event.preventDefault()
          closeMenu(true)
        } 
        else if(event.key === 'Tab'){
          closeMenu(false)
        }
    }

    return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>       
        {trigger({ref: buttonRef,onClick: () => (open ? closeMenu(true) : openMenu('first')), onKeyDown: handleTriggerKeyDown,'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': menuId,})}
        {open? (
            <div id={menuId} role="menu" aria-label={menuLabel} onKeyDown={handleMenuKeyDown} className={cn('animate-fade-in absolute top-full z-50 mt-2 min-w-56 rounded-lg border border-line-strong bg-surface-raised p-1.5 shadow-2xl shadow-black/50', align === 'end'? 'right-0': 'left-0', menuClassName)}>
                {items.map((item, index) => {
                    if(!item.onSelect){
                    return (
                        <div key={item.id} role="presentation" className="px-2.5 py-2 text-xs leading-snug text-subtle">
                            {item.label}
                        </div>
                    )
                }
            const Icon = item.icon
            const active = index === activeIndex
            return (
                <div key={item.id}>
                    {item.separatorBefore? <div role="separator" className="my-1.5 h-px bg-line" />: null}
                    <button ref={(node) => {
                        itemRefs.current[index] = node
                    }} type="button" role="menuitem" tabIndex={-1} onMouseEnter={() => setActiveIndex(index)} onClick={() => {
                        item.onSelect?.()
                        closeMenu(true)
                    }} className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors', active ? 'bg-field text-foreground' : 'text-muted', item.tone === 'danger' && (active ? 'text-citrus' : 'text-citrus/90') )}>
                        {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
                        <span className="min-w-0 flex-1">
                            {item.label}
                            {item.description? (
                                <span className="mt-0.5 block text-xs leading-snug text-subtle">
                                    {item.description}
                                </span>
                            ) : null}
                        </span>
                        {item.selected ? <Check className="size-4 shrink-0 text-jade-soft" aria-hidden="true" /> : null}
                    </button>
                </div>
            )})}
        </div>
      ): null}
    </div>
    )
}