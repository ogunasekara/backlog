import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { MediaType } from '@/lib/types'

/** Opens search, scoped to the type being viewed. Icon-only on phones. */
export function AddLink({ type, className }: { type: MediaType | null; className?: string }) {
  return (
    <Button asChild className={cn('max-md:size-11 max-md:p-0', className)}>
      <Link to={type ? `/search?type=${type}` : '/search'} aria-label="Add">
        <Plus className="size-5 md:size-4" aria-hidden />
        <span className="max-md:hidden">Add</span>
      </Link>
    </Button>
  )
}
