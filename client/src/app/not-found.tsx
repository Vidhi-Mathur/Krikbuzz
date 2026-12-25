import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button'

export default function NotFound(){
    return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
        <p className="font-display text-xs font-semibold tracking-[0.2em] text-orchid-soft uppercase">
            404 · Outside the boundary
        </p>
        <h1 className="font-display mt-3 text-4xl leading-[0.92] font-extrabold tracking-tight text-foreground uppercase sm:text-5xl">
            That page went for a six
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
            We could not find the page you were looking for. Head back to the match centre and pick up the live action.
        </p>
        <Link href="/" className={buttonClasses({ variant: 'primary', size: 'lg', className: 'mt-6' })}>
            <SearchX className="size-4" aria-hidden="true" />
            Back to match centre
        </Link>
    </div>
    )
}
