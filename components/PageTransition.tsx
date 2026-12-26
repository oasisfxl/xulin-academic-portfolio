"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Animate content once, not the compositing layer around the entire page.
  return (
    <main
      id="main-content"
      className="relative z-10 route-content"
      key={pathname}
    >
      {children}
    </main>
  );
}
