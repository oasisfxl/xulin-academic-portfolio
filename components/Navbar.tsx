"use client";

import { Appearance } from "./Appearance";
import { useLanguage } from "@/components/LanguageProvider";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Applause } from "./Applause";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

const navItems = [
  { href: "/", key: "nav.home" },
  { href: "/publications", key: "nav.publications" },
  { href: "/projects", key: "nav.projects" },
  { href: "/notes", key: "nav.notes" },
  { href: "/about", key: "nav.about" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const likePath = /^\/(projects|notes)\/[^/]+$/.test(pathname)
    ? pathname
    : "/";
  const { language, t, toggleLanguage } = useLanguage();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [indicator, setIndicator] = useState({ x: 0, width: 0 });
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const active = track.current?.querySelector<HTMLElement>(
        '[aria-current="page"]',
      );
      if (active)
        setIndicator({ x: active.offsetLeft, width: active.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (track.current) observer.observe(track.current);
    return () => observer.disconnect();
  }, [pathname, language]);
  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <nav
        className="page-shell nav-shell"
        aria-label={language === "zh" ? "主导航" : "Main navigation"}
      >
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="brand"
          aria-label="Xulin Fu, Home"
        >
          <span className="brand-mark editorial">
            F<span>.</span>
          </span>
          <span className="brand-name">Xulin Fu</span>
        </Link>
        <div className="desktop-nav" ref={track}>
          <motion.span
            className="nav-indicator"
            initial={false}
            animate={{ x: indicator.x, width: indicator.width }}
            transition={
              reduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 380, damping: 36 }
            }
          />
          {navItems.map(({ href, key }) => (
            <Link
              key={href}
              href={href}
              aria-current={
                (href === "/" ? pathname === href : pathname.startsWith(href))
                  ? "page"
                  : undefined
              }
            >
              {t(key)}
            </Link>
          ))}
        </div>
        <div className="nav-utilities">
          <Appearance />
          <button
            className="language-toggle"
            type="button"
            onClick={toggleLanguage}
            aria-label={
              language === "en" ? "Switch to Chinese" : "Switch to English"
            }
          >
            {language === "en" ? "中" : "EN"}
          </button>
          <Applause key={likePath} path={likePath} />
          <button
            className="icon-button mobile-menu-button"
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close navigation" : "Open navigation"}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-navigation"
            className="mobile-navigation page-shell"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
          >
            {navItems.map(({ href, key }, i) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={
                  (href === "/" ? pathname === href : pathname.startsWith(href))
                    ? "page"
                    : undefined
                }
              >
                <span className="tabular-nums">0{i + 1}</span>
                {t(key)}
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
