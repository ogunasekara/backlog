import { Tabs as TabsPrimitive } from 'radix-ui'
import { SCOPE_LABELS } from '@/lib/labels'
import type { SearchScope } from '@/lib/types'

const TABS: SearchScope[] = ['all', 'movie', 'tv', 'book', 'game']

/** The All / Movies / TV / Books / Games pills. Goes inside a `Tabs` root. */
export function TypeTabs() {
  return (
    <TabsPrimitive.List aria-label="Type" className="flex gap-0.5 sm:gap-1.5">
      {TABS.map((value) => (
        <TabsPrimitive.Trigger
          key={value}
          value={value}
          className="h-11 rounded-full px-2.5 text-[0.9375rem] font-semibold whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring data-[state=active]:bg-primary data-[state=active]:px-3.5 data-[state=active]:text-primary-foreground sm:px-3.5"
        >
          {SCOPE_LABELS[value]}
        </TabsPrimitive.Trigger>
      ))}
    </TabsPrimitive.List>
  )
}
