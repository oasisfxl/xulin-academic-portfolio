import { LanguageProvider } from "@/components/LanguageProvider";
import { SiteFrame } from "@/components/SiteFrame";
import type { Metadata } from "next";
import "./globals.css";
import { themeScript } from "@/lib/theme";

export const metadata: Metadata = {
  title: {
    default: "Xulin Fu | Embodied Intelligence",
    template: "%s | Xulin Fu",
  },
  description:
    "Personal academic portfolio for Xulin Fu, focused on embodied intelligence, robot learning, humanoid manipulation, and imitation learning.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <LanguageProvider>
          <SiteFrame>{children}</SiteFrame>
        </LanguageProvider>
      </body>
    </html>
  );
}
