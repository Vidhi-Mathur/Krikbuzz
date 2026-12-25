import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

const fieldBase ='w-full rounded-md border border-line-strong bg-field text-[15px] text-foreground transition-colors placeholder:text-subtle hover:border-foreground/25 focus:border-orchid-soft focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orchid-soft disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-citrus'

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref){
    return <input ref={ref} className={cn(fieldBase, 'h-11 px-3', className)} {...props} />
    }
)

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref){
    return <textarea ref={ref} className={cn(fieldBase, 'min-h-20 resize-none px-3 py-2.5', className)} {...props} />
    }
)

export function FieldError({ id, message }: { id: string; message?: string | null }){
    if(!message) return null
    return (
        <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-citrus">
            {message}
        </p>
    )
}
