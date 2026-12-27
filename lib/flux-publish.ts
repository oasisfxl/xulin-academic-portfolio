import { getAllContent, getContentBySlug, type ContentKind } from "./content";
import {
  Conflict,
  readRepositoryFile,
  writeRepositoryFile,
} from "./github-content";
import { assemble, type Input } from "./flux-sync";
import {
  digest,
  FluxError,
  insist,
  vault,
  readJSON,
  writeJSON,
} from "./flux-store";
import { compile } from "@mdx-js/mdx";
import { checkMarkup } from "./publication.mjs";
import remarkGfm from "remark-gfm";
import { parse, stringify } from "yaml";

const kinds = ["projects", "notes"] as const;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const filePath = (kind: ContentKind, slug: string, nested: boolean) =>
  "content/" + kind + "/" + slug + (nested ? "/index.mdx" : ".mdx");
function linkKey(input: Input) {
  if (input.documentId === undefined) return;
  insist(
    typeof input.documentId === "string" &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(input.documentId),
  );
  return "links/" + input.documentId;
}
export async function catalog(input: Input) {
  // Only paired clients may use this catalog. Do not expose private IDs in
  // public pages, or infer a binding from a matching title.
  if (input.library === true) {
    const items = kinds.flatMap((kind) =>
      getAllContent(kind)
        .filter(({ meta }) => meta.visibility === "public")
        .map(({ meta }) => ({
          kind,
          slug: meta.slug,
          type: meta.type,
          title: meta.title,
          summary: meta.summary,
          cover: meta.cover || "",
          tags: meta.tags,
          date: meta.updated || meta.date || meta.year || "",
        })),
    );
    const links = await vault.scan("links/");
    const bindings: Record<string, string> = {};
    for (let i = 0; i < links.length; i += 6) {
      await Promise.all(
        links.slice(i, i + 6).map(async ({ path }) => {
          const target = (
            await readJSON<{ slug: string; kind: string }>("links/" + path)
          )?.value;
          if (
            target &&
            items.some(
              (item) => item.kind === target.kind && item.slug === target.slug,
            )
          )
            bindings[path] = target.kind + "/" + target.slug;
        }),
      );
    }
    return { items, bindings };
  }
  const key = linkKey(input);
  const link = key
    ? (await readJSON<{ slug: string; kind: string }>(key))?.value
    : null;
  return {
    linked: link && link.kind === input.kind ? link.slug : undefined,
    items: kinds.flatMap((kind) =>
      getAllContent(kind).map(({ meta, revision, nested }) => ({
        kind,
        slug: meta.slug,
        title: meta.title,
        visibility: meta.visibility,
        featured: !!meta.featured,
        summary: meta.summary,
        revision,
        nested,
        cover: meta.cover || "",
        coverTone: meta.coverTone,
        coverFit: meta.coverFit,
      })),
    ),
  };
}
export const accepted: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  pdf: "application/pdf",
};
function valid(bytes: Buffer, ext: string) {
  const at = (i: number, s: string) =>
    bytes.subarray(i, i + s.length).toString("latin1") === s;
  switch (ext) {
    case "png":
      return at(0, "\x89PNG\r\n\x1a\n");
    case "jpeg":
    case "jpg":
      return at(0, "\xff\xd8\xff");
    case "webp":
      return at(0, "RIFF") && at(8, "WEBP");
    case "gif":
      return at(0, "GIF87a") || at(0, "GIF89a");
    case "pdf":
      return at(0, "%PDF");
    case "webm":
      return at(0, "\x1a\x45\xdf\xa3");
    default:
      return at(4, "ftyp");
  }
}
export function target(input: Input) {
  const { kind, slug } = input;
  insist(
    (kind === "notes" || kind === "projects") &&
      typeof slug === "string" &&
      slug.length <= 128 &&
      slugPattern.test(slug),
    "网址格式错误",
  );
  return { kind: kind as ContentKind, slug };
}
function date() {
  return new Date().toISOString().slice(0, 10);
}
const badVersion = "网站版本已更改，请刷新并核对后再操作";
function unpack(source: string) {
  const header = source
    .replace(/\r\n/g, "\n")
    .match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
  insist(header, "无法读取旧版本");
  return {
    meta: parse(header[1], { maxAliasCount: 0 }) as Record<string, unknown>,
    body: header[2].trim(),
  };
}
export async function publication(input: Input) {
  const { action, revision } = input;
  const { kind, slug } = target(input);
  const nested = input.nested === true;
  const path = filePath(kind, slug, nested);
  const key = linkKey(input);
  insist(
    revision === null ||
      (typeof revision === "string" && /^[a-f0-9]{40}$/.test(revision)),
  );
  const prior = await readRepositoryFile(path);
  insist((prior?.revision ?? null) === revision, badVersion, 409);
  const previous = prior
    ? unpack(prior.source)
    : { meta: {} as Record<string, unknown>, body: "" };
  const { meta } = previous;
  let body = previous.body;
  const blobs: { path: string; bytes: Buffer }[] = [];
  if (action === "withdraw") {
    // Never read an unpublished local draft, even for its title or attachments.
    insist(prior && meta.visibility !== "hidden", "此文稿尚未发布", 409);
    meta.visibility = "hidden";
    meta.featured = false;
  } else {
    insist(
      action === "publish" && input.confirm === true,
      "请明确确认公开发布",
    );
    if (!prior) {
      insist(
        !nested &&
          !getContentBySlug("projects", slug) &&
          !getContentBySlug("notes", slug),
        "该网址已被使用",
        409,
      );
      const other = kind === "notes" ? "projects" : "notes";
      for (const file of [
        filePath(kind, slug, true),
        filePath(other, slug, true),
        filePath(other, slug, false),
      ])
        insist(!(await readRepositoryFile(file)), "该网址已被使用", 409);
    }
    const packet = await assemble(input, "release/");
    insist(packet.length <= 17 * 1024 * 1024, "文稿包过大", 413);
    const { article, attachments } = JSON.parse(packet.toString());
    insist(
      article &&
        typeof article.title === "string" &&
        article.title.trim() &&
        typeof article.body === "string" &&
        article.body.trim() &&
        Array.isArray(article.tags) &&
        article.tags.every((tag: unknown) => typeof tag === "string") &&
        Array.isArray(attachments) &&
        attachments.length <= 36,
      "请填写标题和正文",
    );
    const { summary, featured } = input;
    insist(
      typeof summary === "string" && summary.trim() && summary.length <= 500,
      "请填写摘要（500 字以内）",
    );
    const type = (
      {
        笔记: "Note",
        随笔: "Note",
        论文: "Paper",
        复现: "Reproduction",
        项目: "Project",
      } as Record<string, string>
    )[article.kind];
    insist(
      typeof type === "string" && (type === "Note") === (kind === "notes"),
      "文稿类型与网址不匹配",
    );
    body = article.body.trim();
    let cover = article.colorCover ? "" : article.cover || meta.cover || "";
    if (input.removeCover === true) cover = "";
    insist(typeof cover === "string");
    const urls: string[] = [];
    for (const a of attachments) {
      insist(
        typeof a.ext === "string" &&
          Object.hasOwn(accepted, a.ext) &&
          typeof a.data === "string",
      );
      const bytes = Buffer.from(a.data, "base64");
      insist(valid(bytes, a.ext), "附件格式或内容不匹配");
      const file = digest(bytes) + "." + a.ext;
      urls.push("/api/flux/files/" + kind + "/" + slug + "/" + file);
      blobs.push({ path: "publications/" + file, bytes });
    }
    function rewrite(s: string) {
      return s.replace(/flux-asset:(\d+)\b/g, (_, idx) => {
        insist(urls[Number(idx)], "附件引用无效");
        return urls[Number(idx)];
      });
    }
    body = rewrite(body);
    cover = rewrite(cover);
    insist(
      !/flux-asset:|media\/[0-9a-f-]{36}\./.test(body + cover),
      "请检查未关联的附件",
    );
    insist(!cover || /^(https:\/\/|\/(?!\/))/.test(cover), "封面格式不正确");
    body = body.replace(
      /!\[([^\]\n]*)\]\((\/api\/flux\/files\/[^)\s]+?)(?:\s+"([^"]*)")?\)/g,
      (_, alt, url, caption) => {
        const text = String(caption || alt)
          .replace(/&/g, "&amp;")
          .replace(/"/g, "&quot;")
          .replace(/</g, "&lt;");
        if (/\.(mp4|m4v|mov|webm)$/.test(url))
          return '<Video src="' + url + '" caption="' + text + '" />';
        if (url.endsWith(".pdf"))
          return "[" + (alt || "PDF") + "](" + url + ")";
        return (
          '<Figure src="' +
          url +
          '" alt="' +
          text +
          '" caption="' +
          (caption ? text : "") +
          '" />'
        );
      },
    );
    // Literal formula braces in Markdown are not MDX expressions.
    body = body.replace(
      /(\x60{3,}[\s\S]*?\x60{3,}|\x60[^\n\x60]*\x60)|(\$\$[\s\S]*?\$\$|\$[^\n$]+\$)/g,
      (all, code) =>
        code ||
        all.replace(/[{}]/g, (c: string) => (c === "{" ? "&#123;" : "&#125;")),
    );
    Object.assign(meta, {
      title: article.title.trim(),
      tags: article.tags,
      summary: summary.trim(),
      featured: featured === true,
      visibility: "public",
      type: meta.type || type,
    });
    if (cover) meta.cover = cover;
    else delete meta.cover;
    // A publication can keep its existing artwork, or explicitly replace it.
    // A new image uses the same crop as the Flux preview.
    if (article.cover && input.replaceArtwork === true) meta.coverFit = "cover";
    if (!meta.coverTone || article.colorCover === true)
      meta.coverTone =
        (
          {
            "#7262a8": "iris",
            "#387d78": "sage",
            "#b2684d": "antique",
            "#545969": "pearl",
          } as Record<string, string>
        )[article.tone] || "mist";
    if (kind === "notes") {
      meta.date ??= date();
      meta.updated = date();
    } else {
      meta.year ??= date().slice(0, 4);
      meta.status ??= type === "Reproduction" ? "Reproduced" : "In Progress";
    }
    try {
      await compile(body, { remarkPlugins: [remarkGfm, checkMarkup] });
    } catch {
      throw new FluxError(
        400,
        "正文包含不支持的 MDX 语法，请检查 HTML、花括号和链接",
      );
    }
  }
  const source =
    "---\n" +
    stringify(meta, {
      lineWidth: 0,
      defaultStringType: "QUOTE_DOUBLE",
      defaultKeyType: "PLAIN",
    }) +
    "---\n\n" +
    body +
    "\n";
  insist(Buffer.byteLength(source) < 1000000, "网站单篇文字上限为 1 MB", 413);
  for (const b of blobs) {
    if (!(await vault.read(b.path))) await vault.write(b.path, b.bytes, null);
  }
  try {
    const rev = await writeRepositoryFile(
      path,
      source,
      "Flux: " + action + " " + kind + "/" + slug,
      revision,
    );
    // A completed Git write must not be retried if the private shortcut fails.
    let linkWarning = false;
    if (key) {
      try {
        const old = await readJSON<{ kind: string; slug: string }>(key);
        if (old?.value.slug !== slug || old.value.kind !== kind)
          await writeJSON(key, { kind, slug }, old?.rev ?? null);
      } catch {
        linkWarning = true;
      }
    }
    return {
      linkWarning,
      kind,
      slug,
      revision: rev,
      nested,
      visibility: meta.visibility,
      title: meta.title,
      summary: meta.summary,
      featured: !!meta.featured,
      cover: meta.cover || "",
      coverTone: meta.coverTone,
      coverFit: meta.coverFit,
    };
  } catch (e) {
    if (e instanceof Conflict) throw new FluxError(409, badVersion);
    throw e;
  }
}
