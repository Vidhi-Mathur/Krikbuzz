import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

const sizeStyles = {
    sm: { full: 'h-5', fullPad: 'px-1.5 py-1', mark: 'size-7', markPad: 'p-1' },
    md: { full: 'h-7', fullPad: 'px-2 py-1.5', mark: 'size-9', markPad: 'p-1' },
    lg: { full: 'h-10', fullPad: 'px-3 py-2', mark: 'size-14', markPad: 'p-1.5' }
} as const

export function Logo({ variant = 'full', size = 'md', withLink = true, priority = false, className }: { variant?: 'full' | 'mark', size?: keyof typeof sizeStyles, withLink?: boolean, priority?: boolean, className?: string }){
    const styles = sizeStyles[size]
    const artwork = variant === 'full'? (
        <span className={cn('inline-flex items-center rounded-md bg-logo-plate shadow-sm shadow-black/30', styles.fullPad )}>
            <Image src="/krikbuzz-live.png" alt="Krikbuzz Live" width={545} height={129} priority={priority} className={cn('w-auto', styles.full)} />
        </span>
        ): (
        <span className={cn('inline-flex items-center justify-center rounded-[8px] bg-logo-plate', styles.markPad )}>
            <Image src="/krikbuzz-mark.png" alt="Krikbuzz Live" width={182} height={182} priority={priority} className={cn('w-auto', styles.mark)} />
        </span>
    )
    if(!withLink){
        return (
            <span className={cn('inline-flex', className)}>
                {artwork}
            </span>
        )
    }
    return (
        <Link href="/" aria-label="Krikbuzz Live — home" className={cn('inline-flex shrink-0 items-center rounded-md', className)} >
            {artwork}
        </Link>
    )
}