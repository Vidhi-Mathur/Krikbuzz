'use client'
import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Dialog({ open, onClose, title, description, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: string; description?: string; children?: React.ReactNode; footer?: React.ReactNode; size?: 'sm' | 'md' | 'lg' }){
    const dialogRef = useRef<HTMLDialogElement>(null)
    const titleId = useId()
    const descriptionId = useId()

    useEffect(() => {
        const dialog = dialogRef.current
        if(!dialog) return
        if(open && !dialog.open) dialog.showModal()
        else if(!open && dialog.open) dialog.close()
    }, [open])

    const sizeClass = size === 'sm'? 'max-w-sm': size === 'lg'? 'max-w-2xl': 'max-w-lg'

    return (
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} onClose={onClose} onClick={(event) => {
            if(event.target === dialogRef.current) onClose()
    }} className={cn('m-auto max-h-[88dvh] w-[calc(100%-2rem)] overflow-y-auto border-0 bg-transparent p-0 text-foreground', sizeClass)}>
        <div className="rounded-xl border border-line-strong bg-surface shadow-2xl shadow-black/60">
            <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                    <h2 id={titleId} className="font-display text-2xl leading-none font-bold tracking-wide text-foreground uppercase">
                        {title}
                    </h2>
                    {description? (
                        <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-muted">
                            {description}
                        </p>
                    ): null}
                </div>
                <button type="button" onClick={onClose} aria-label="Close dialog" className="-mt-1 -mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-field hover:text-foreground">
                    <X className="size-4" aria-hidden="true" />
                </button>
            </div>
            {children?
                <div className="px-5 pt-4 text-sm text-muted sm:px-6">          
                    {children}
                </div> 
            : null}
            {footer? (
                <div className="flex flex-wrap justify-end gap-2 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">{footer}</div>
                ): (
                <div className="h-5 sm:h-6" />
            )}
        </div>
    </dialog>
    )
}