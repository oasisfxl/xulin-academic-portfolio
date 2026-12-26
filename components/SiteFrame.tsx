"use client";

import { CompanionProvider } from "./companions/Companions";
import { FreeCompanions } from "./companions/Perch";
import { Footer } from "@/components/Footer";
import { GitHubFloatingButton } from "@/components/GitHubFloatingButton";
import { Navbar } from "@/components/Navbar";
import { PageTransition } from "@/components/PageTransition";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isStudio = pathname.startsWith("/studio");

  if (isStudio) {
    return (
      <CompanionProvider>
        <div className="studio-route min-h-screen">
          <PageTransition>{children}</PageTransition>
          <FreeCompanions />
        </div>
      </CompanionProvider>
    );
  }

  return (
    <CompanionProvider>
      <div aria-hidden="true" className="public-background" />
      <div className="relative z-10" data-site-content>
        <Navbar />
        <PageTransition>{children}</PageTransition>
        <Footer />
        <GitHubFloatingButton />
        <FreeCompanions />
      </div>
    </CompanionProvider>
  );
}
