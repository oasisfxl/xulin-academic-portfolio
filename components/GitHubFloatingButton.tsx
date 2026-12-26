import { Mail } from "lucide-react";

export function GitHubFloatingButton() {
  return (
    <div className="fixed bottom-6 left-3 z-30 hidden flex-col gap-3 lg:flex">
      <a
        className="grid h-8 w-8 place-items-center rounded-full bg-[var(--subtle)] text-[var(--muted)] transition hover:scale-105 hover:text-[var(--accent)]"
        href="mailto:xulinfu2002@gmail.com"
        aria-label="Email Xulin Fu"
        title="Email"
      >
        <Mail size={14} />
      </a>
      <a
        className="grid h-8 w-8 place-items-center rounded-full bg-[var(--subtle)] text-[var(--muted)] transition hover:scale-105 hover:text-[var(--accent)]"
        href="https://github.com/oasisfxl"
        target="_blank"
        rel="noreferrer"
        aria-label="Open Xulin Fu on GitHub"
        title="GitHub"
      >
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 2C6.48 2 2 6.58 2 12.24c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-1.05-.01-1.9-2.51.47-3.16-.63-3.36-1.2-.11-.29-.6-1.2-1.03-1.44-.35-.19-.85-.66-.01-.67.79-.01 1.35.74 1.54 1.05.9 1.55 2.34 1.12 2.91.85.09-.67.35-1.12.64-1.38-2.22-.26-4.55-1.14-4.55-5.05 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.22 9.22 0 0 1 12 6.99c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.92-2.34 4.79-4.57 5.05.36.32.68.93.68 1.89 0 1.37-.01 2.47-.01 2.8 0 .27.18.59.69.49A10.1 10.1 0 0 0 22 12.24C22 6.58 17.52 2 12 2Z" />
        </svg>
      </a>
    </div>
  );
}
