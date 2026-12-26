import type { ContentDocument, ContentKind, ContentMeta } from "@/lib/content";
import type { Project } from "@/data/projects";
import { parse, stringify } from "yaml";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";
import { defaultCoverTone } from "@/lib/covers";

export type StudioDocument = ContentDocument & { kind: ContentKind };
export type Draft = {
  id: string;
  kind: ContentKind;
  meta: ContentMeta;
  body: string;
  revision: string | null;
  nested?: boolean;
  fixed: boolean;
};
export function today() {
  const now = new Date();
  return new Date(+now - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function fromDocument(doc: StudioDocument): Draft {
  return {
    id: doc.kind + "/" + doc.meta.slug,
    kind: doc.kind,
    meta: doc.meta,
    body: doc.source,
    revision: doc.revision || null,
    nested: doc.nested,
    fixed: true,
  };
}
export function createDraft(
  type: Project["type"] = "Note",
  project?: Project,
): Draft {
  const note = type === "Note" && !project;
  const kind = note ? "notes" : "projects";
  const slug =
    project?.slug ||
    (note ? "note-" : "work-") + crypto.randomUUID().slice(0, 8);
  return {
    id: kind + "/" + slug,
    revision: null,
    kind,
    fixed: !!project,
    body: "",
    meta: {
      slug,
      title: "",
      subtitle: "",
      summary: "",
      visibility: "hidden",
      tags: [],
      type,
      featured: false,
      coverTone: defaultCoverTone(slug),
      ...(note
        ? { date: today() }
        : { year: today().slice(0, 4), status: "In Progress" }),
      ...(project
        ? {
            title: project.title,
            subtitle: project.subtitle,
            summary: project.description,
            status: project.status,
            tags: project.tags,
            year: project.year,
            cover: project.cover,
            coverFit: project.coverFit,
            visibility: project.visibility,
            links: project.links,
            featured: project.featured,
            coverTone: project.coverTone || defaultCoverTone(slug),
          }
        : {}),
    },
  };
}
function strings(v: unknown) {
  return Array.isArray(v)
    ? v.filter((s): s is string => typeof s === "string")
    : [];
}
export function importDraft(text: string, fileName: string) {
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const front = input.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (input.startsWith("---\n") && !front)
    throw Error("Missing front matter delimiter");
  const raw = front ? parse(front[1], { maxAliasCount: 0 }) : {};
  const str = (s: unknown) => (typeof s === "string" ? s : "");
  const type =
    raw.type === "Note"
      ? "Note"
      : (["Paper", "Reproduction", "Project", "Experiment"] as const).find(
          (v) => v === raw.type,
        ) || (raw.year ? "Project" : "Note");
  const d = createDraft(type);
  const m = d.meta;
  const slug = str(raw.slug) || fileName.replace(/\.mdx?$/i, "");
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) m.slug = slug;
  d.body = input.slice(front?.[0].length || 0).trim();
  const heading = d.body.match(/^# (.+)\n/);
  m.title = str(raw.title) || heading?.[1] || fileName.replace(/\.mdx?$/i, "");
  if (!raw.title && heading) d.body = d.body.slice(heading[0].length).trim();
  m.summary = str(raw.summary) || str(raw.description);
  m.subtitle = str(raw.subtitle);
  m.tags = strings(raw.tags);
  m.relatedProjects = strings(raw.relatedProjects);
  m.featured = raw.featured === true;
  m.cover = str(raw.cover);
  if (raw.coverFit === "contain") m.coverFit = "contain";
  if (["mist", "iris", "sage", "pearl", "antique"].includes(raw.coverTone))
    m.coverTone = raw.coverTone;
  if (d.kind === "notes") m.date = str(raw.date) || today();
  else {
    m.year = String(raw.year || m.year);
    m.status = str(raw.status) || m.status;
  }
  m.links = Object.fromEntries(
    ["paper", "code", "demo", "note"].map((k) => [k, str(raw.links?.[k])]),
  );
  return d;
}
// Chat tools may copy either the code block contents or the enclosing Markdown fence.
export function pastedDraft(text: string) {
  const source = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  const wrapper = source.match(
    /^(`{3,}|~{3,})[ \t]*(?:markdown|md|mdx)[ \t]*\n([\s\S]*?)\n\1$/i,
  );
  const draft = importDraft((wrapper?.[2] ?? source).trim(), "");
  if (!draft.body.trim()) throw Error("Empty draft");
  draft.meta.featured = false;
  return draft;
}
export function excerpt(body: string, tree = fromMarkdown(body)) {
  const paragraphs = tree.children.filter((node) => node.type === "paragraph");
  return paragraphs
    .map((node) =>
      toString(node, { includeImageAlt: false, includeHtml: false }),
    )
    .filter((line) => !/\|\s*:?-{2,}:?\s*\|/.test(line))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 145);
}
export function download(d: Draft) {
  const source =
    "---\n" +
    stringify({ ...d.meta, summary: d.meta.summary || excerpt(d.body) }) +
    "---\n\n" +
    d.body +
    "\n";
  const url = URL.createObjectURL(
    new Blob([source], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = d.meta.slug + ".mdx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
