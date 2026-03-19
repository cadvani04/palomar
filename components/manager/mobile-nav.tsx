'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Users, Home, FileText, Wrench } from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { href: '/manager', label: 'Home', icon: LayoutDashboard },
  { href: '/manager/residents', label: 'Residents', icon: Users },
  { href: '/manager/units', label: 'Units', icon: Home },
  { href: '/manager/notes', label: 'Notes', icon: FileText },
  { href: '/manager/requests', label: 'Requests', icon: Wrench },
]

export function MobileNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-card/95 backdrop-blur border-t border-border">
      <div
        className="flex items-center justify-around px-1 py-2"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {navItems.map(item => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-150 min-w-[52px]',
                isActive
                  ? 'text-primary bg-primary/10'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              <item.icon className={cn('h-5 w-5', isActive && 'stroke-[2.5]')} />
              <span className={cn('text-[10px] font-medium', isActive && 'font-semibold')}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
