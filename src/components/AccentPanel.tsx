import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The amber panel that leads the Up next and item screens. On phones it's a band across
 * the top of the page (the negative margins cancel the page's padding); from md up it
 * sits in the shell's amber sidebar, below the navigation.
 */
export function AccentPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        '-mx-4 -mt-4 flex flex-col gap-3 brand-surface px-5 pt-4 pb-6 md:fixed md:top-36 md:bottom-0 md:left-0 md:z-10 md:m-0 md:w-72 md:gap-6 md:overflow-y-auto md:px-8 md:pt-2 md:pb-8 lg:w-88',
        className,
      )}
    >
      {children}
    </div>
  )
}
