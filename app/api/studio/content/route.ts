import { isAdminRequest } from "@/lib/admin-auth";
import { blobRevision, getContentBySlug } from "@/lib/content";
import { checkMarkup, safeUrl } from "@/lib/publication.mjs";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { Conflict, writeRepositoryFile } from "@/lib/github-content";
import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const validKinds = new Set(["notes", "projects"]);
const validVisibilities = new Set(["public", "locked", "hidden"]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return new NextResponse(null, { status: 401 });

  const input = (await request.json()) as Record<string, unknown>;
  const kind = text(input.kind);
  const slug = text(input.slug);
  const title = text(input.title);
  const summary = text(input.summary);
  const body = typeof input.body === "string" ? input.body.trim() : "";
  const visibility = text(input.visibility);
  const revision = input.revision;
  if (
    !validVisibilities.has(visibility) ||
    (revision !== null &&
      (typeof revision !== "string" || !/^[0-9a-f]{40}$/.test(revision)))
  )
    return NextResponse.json(
      { error: "Invalid visibility or revision." },
      { status: 400 },
    );
  if (!validKinds.has(kind)) {
    return NextResponse.json(
      { error: "Unsupported content type." },
      { status: 400 },
    );
  }

  if (!slugPattern.test(slug)) {
    return NextResponse.json(
      { error: "Slug must use lowercase letters, numbers, and hyphens." },
      { status: 400 },
    );
  }

  if (!title || !summary || !body) {
    return NextResponse.json(
      { error: "Title, summary, and document body are required." },
      { status: 400 },
    );
  }

  const data: Record<
    string,
    string | string[] | boolean | Record<string, string>
  > = {
    title,
    subtitle: text(input.subtitle),
    summary,
    visibility,
    tags: stringList(input.tags),
    type: text(input.type) || (kind === "notes" ? "Note" : "Project"),
    featured: input.featured === true,
    coverTone: text(input.coverTone) || "mist",
  };

  if (kind === "notes") {
    data.date = text(input.date);
    data.updated = text(input.updated) || text(input.date);
  } else {
    data.year = text(input.year);
    data.status = text(input.status) || "In Progress";
  }

  const cover = text(input.cover);
  const relatedProjects = stringList(input.relatedProjects);
  if (cover) data.cover = cover;
  if (cover && input.coverFit === "contain") data.coverFit = "contain";
  if (relatedProjects.length > 0) data.relatedProjects = relatedProjects;

  const links = {
    paper: text(input.paperLink),
    code: text(input.codeLink),
    demo: text(input.demoLink),
    note: text(input.noteLink),
  };
  const cleanLinks = Object.fromEntries(
    Object.entries(links).filter(([, value]) => value),
  );
  if (Object.keys(cleanLinks).length > 0) data.links = cleanLinks;

  if (![cover, ...Object.values(links)].every(safeUrl))
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  try {
    await compile(body, { remarkPlugins: [remarkGfm, checkMarkup] });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Invalid document" },
      { status: 400 },
    );
  }
  const base = "content/" + kind + "/" + slug;
  const nested = input.nested === true && !!revision;
  if (
    !revision &&
    (getContentBySlug(kind === "notes" ? "projects" : "notes", slug) ||
      getContentBySlug(kind === "notes" ? "notes" : "projects", slug))
  )
    return NextResponse.json({ error: "Version conflict" }, { status: 409 });
  const relativePath = base + (nested ? "/index.mdx" : ".mdx");
  const source = matter.stringify(body + "\n", data);
  const published = process.env.NODE_ENV === "production";
  let nextRevision;
  try {
    if (published) {
      nextRevision = await writeRepositoryFile(
        relativePath,
        source,
        "Update " + kind + ": " + title,
        revision,
      );
    } else {
      const target = path.join(process.cwd(), relativePath);
      await fs.mkdir(path.dirname(target), { recursive: true });
      const read = async (file: string) =>
        fs.readFile(file, "utf8").catch((e) => {
          if (e.code === "ENOENT") return null;
          throw e;
        });
      const current = await read(target);
      if (
        (current === null ? null : blobRevision(current)) !== revision ||
        (await read(base + (nested ? ".mdx" : "/index.mdx"))) !== null
      )
        throw new Conflict();
      await fs.writeFile(target, source, { flag: revision ? "w" : "wx" });
      nextRevision = blobRevision(source);
    }
  } catch (e) {
    if (e instanceof Conflict || (e as NodeJS.ErrnoException).code === "EEXIST")
      return NextResponse.json({ error: "Version conflict" }, { status: 409 });
    return NextResponse.json(
      { error: "Could not write document." },
      { status: 502 },
    );
  }
  return NextResponse.json({
    path: relativePath,
    published,
    slug,
    revision: nextRevision,
  });
}
