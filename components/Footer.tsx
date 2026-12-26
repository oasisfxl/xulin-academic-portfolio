"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-shell">
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Xulin Fu</span>
          <a href="mailto:xulinfu2002@gmail.com">
            xulinfu2002@gmail.com
            <ArrowUpRight size={13} />
          </a>
          <div>
            <a
              href="https://github.com/oasisfxl"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
              <ArrowUpRight size={13} />
            </a>
            <Link href="/studio">
              Studio
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
