import { createHmac } from "node:crypto";
import {
  addHearts,
  DAILY_HEARTS,
  HEART_BATCH,
  type Tally,
} from "@/lib/applause";
import { getPublicContent } from "@/lib/content";
import { getPublicProjects } from "@/lib/projects";
import { projectHref } from "@/lib/project-routing";
import { digest, FluxError, readJSON, writeJSON } from "@/lib/flux-store";

const local = process.env.NODE_ENV === "development";
const preview = new Map<string, Tally>();
const production = process.env.VERCEL_ENV === "production";
const unavailable = () =>
  Response.json({ error: "Unavailable" }, { status: 503 });

// Published content is immutable within a deployment. Avoid parsing every
// Markdown document for each like, but keep live editing in development.
let published: Set<string> | undefined;
function publicPages() {
  if (!published || local) {
    published = new Set([
      ...getPublicContent("notes").map((d) => "/notes/" + d.meta.slug),
      ...getPublicProjects()
        .map(projectHref)
        .filter((path) => path.startsWith("/projects/")),
    ]);
  }
  return published;
}

function target(url: URL) {
  const raw = url.searchParams.get("page");
  if (!raw || raw.length > 768) return;
  let path: string;
  try {
    path = decodeURI(raw);
  } catch {
    return;
  }
  if (path === "/") return "site";
  if (path.length > 256) return;
  // Only published routes are countable. Never take a blob path from a client.
  if (publicPages().has(path)) return digest(path);
}

export async function GET(request: Request) {
  const key = target(new URL(request.url));
  if (!key) return new Response(null, { status: 404 });
  try {
    const tally = production
      ? (await readJSON<Tally>("applause/" + key))?.value
      : preview.get(key);
    return Response.json(
      { total: tally?.total ?? 0 },
      {
        headers: {
          "Cache-Control": production
            ? "public, s-maxage=30, stale-while-revalidate=30"
            : "no-store",
        },
      },
    );
  } catch {
    return unavailable();
  }
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const expectedOrigin =
    (local ? url.protocol : "https:") + "//" + request.headers.get("host");
  if (
    origin !== expectedOrigin ||
    (production &&
      ![
        "https://xulinfu.work",
        "https://xulin-academic-portfolio.vercel.app",
      ].includes(origin))
  )
    return new Response(null, { status: 403 });
  const amount = Number(request.headers.get("x-hearts"));
  const batch = request.headers.get("x-batch") ?? "";
  if (
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > HEART_BATCH ||
    !/^[a-f0-9-]{36}$/.test(batch)
  )
    return new Response(null, { status: 400 });
  const key = target(url);
  if (!key) return new Response(null, { status: 404 });
  if (!production && !local) return unavailable();
  const day = Math.floor(Date.now() / 86400000);
  const ip = request.headers
    .get("x-vercel-forwarded-for")
    ?.split(",")[0]
    .trim();
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (production && (!ip || !secret)) return unavailable();
  const tag = production
    ? createHmac("sha256", secret!)
        .update(["applause", key, day, ip].join(":"))
        .digest("hex")
        .slice(0, 24)
    : "local";
  const path = "applause/" + key;
  // Conditional writes prevent two readers from losing each other's applause.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const record = production ? await readJSON<Tally>(path) : null;
      const before = production ? record?.value : preview.get(key);
      const next = addHearts(before, tag, batch, amount, day);
      if (before !== next) {
        if (production) await writeJSON(path, next, record?.rev ?? null);
        else preview.set(key, next);
      }
      const remaining =
        DAILY_HEARTS -
        (next.recent.find((entry) => entry.tag === tag)?.count ?? 0);
      return Response.json(
        { total: next.total, remaining },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      if (!(error instanceof FluxError && error.status === 409)) break;
    }
  }
  return unavailable();
}
