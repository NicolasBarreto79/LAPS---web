'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export function MainContentWrapper({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === '/';

  return (
    <main className={isHome ? 'flex-1' : 'flex-1 pt-[76px] sm:pt-[88px]'}>
      {children}
    </main>
  );
}

