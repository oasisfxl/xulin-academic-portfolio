import { execFileSync } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import matter from "gray-matter";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import sharp from "sharp";
import { checkMarkup, safeUrl } from "../lib/publication.mjs";

const repository = "git@github.com:oasisfxl/xulin-academic-portfolio.git";
const site = "https://xulin-academic-portfolio.vercel.app";
const usage = [
  "npm run agent:publish -- [--cover /absolute/figure.png] [--submit hidden|locked|public] [--allow-public-cover]",
  "Read one UTF-8 JSON object from stdin. No flags: validate only. Never create local Markdown files.",
  '{"slug":"my-slug","type":"Note","title":"Title","summary":"Short summary","body":"## Section\\n\\nText","visibility":"hidden","featured":false,"tags":[],"date":"YYYY-MM-DD"}',
  "Note: date required. Paper | Project | Reproduction | Experiment: replace date with year (YYYY) and status (Published | Preprint | In Progress | Reproduced | Archived).",
  "Optional: subtitle, links:{paper,code,demo,note}, coverTone: mist | sage | iris | pearl | antique.",
  "Body: MDX using ## sections, GFM tables and fenced code. No front matter or scripts. New slugs only.",
  "Cover: PNG/JPEG/WebP figure, not a PDF. All attachments are public; for hidden/locked require the owner's explicit permission and --allow-public-cover.",
  "Submit only with authorization matching visibility. Uses SSH and an isolated Git index. A successful push is NOT a verified deployment.",
].join("\n");

function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}

function nonempty(v) {
  return typeof v === "string" && v.trim().length > 0;
}

export async function prepare(input, options = {}) {
  requireValue(
    input && typeof input === "object" && !Array.isArray(input),
    "Expected a JSON object.",
  );
  const {
    slug,
    type,
    visibility,
    featured = false,
    tags = [],
    body,
    links = {},
  } = input;
  const fields = [
    "slug",
    "title",
    "subtitle",
    "type",
    "summary",
    "body",
    "visibility",
    "featured",
    "tags",
    "date",
    "year",
    "status",
    "coverTone",
    "links",
  ];
  requireValue(
    Object.keys(input).every((k) => fields.includes(k)),
    "Unsupported field. See --help.",
  );
  requireValue(
    nonempty(slug) &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
      slug.length <= 100,
    "Invalid slug.",
  );
  requireValue(
    ["Note", "Paper", "Project", "Reproduction", "Experiment"].includes(type),
    "Invalid type.",
  );
  requireValue(
    ["hidden", "locked", "public"].includes(visibility),
    "Invalid visibility.",
  );
  requireValue(
    options.submit === undefined || options.submit === visibility,
    "Submission and document visibility must match.",
  );
  requireValue(
    typeof featured === "boolean" && (!featured || visibility !== "hidden"),
    "Invalid gallery setting.",
  );
  requireValue(
    [input.title, input.summary, body].every(nonempty) &&
      !/^---\s*$/m.test(body.trim().split("\n")[0]),
    "Provide title, summary and body without front matter.",
  );
  requireValue(
    !/[\r\n]/.test(input.title) &&
      (input.subtitle === undefined || typeof input.subtitle === "string"),
    "Invalid title or subtitle.",
  );
  requireValue(
    Array.isArray(tags) && tags.every(nonempty),
    "Tags must be strings.",
  );
  requireValue(
    links &&
      !Array.isArray(links) &&
      typeof links === "object" &&
      Object.entries(links).every(
        ([k, v]) =>
          ["paper", "demo", "code", "note"].includes(k) &&
          nonempty(v) &&
          safeUrl(v),
      ),
    "Invalid links.",
  );
  const note = type === "Note";
  const kind = note ? "notes" : "projects";
  const meta = {
    title: input.title.trim(),
    summary: input.summary.trim(),
    type,
    visibility,
    featured,
    tags,
  };
  if (input.subtitle) meta.subtitle = input.subtitle;
  if (Object.keys(links).length) meta.links = links;
  if (note) {
    const d = input.date;
    requireValue(
      typeof d === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().slice(0, 10) === d &&
        !input.year &&
        !input.status,
      "Notes require a valid YYYY-MM-DD date, no year/status.",
    );
    meta.date = d;
  } else {
    requireValue(
      /^\d{4}$/.test(String(input.year)) &&
        !input.date &&
        [
          "Published",
          "Preprint",
          "In Progress",
          "Reproduced",
          "Archived",
        ].includes(input.status),
      "Invalid year or status.",
    );
    meta.year = String(input.year);
    meta.status = input.status;
  }
  if (input.coverTone !== undefined) {
    requireValue(
      ["mist", "iris", "sage", "antique", "pearl"].includes(input.coverTone),
      "Unknown cover tone.",
    );
    meta.coverTone = input.coverTone;
  }
  await compile(body.trim(), { remarkPlugins: [remarkGfm, checkMarkup] });
  const files = new Map();
  if (options.cover !== undefined) {
    requireValue(
      visibility === "public" || options["allow-public-cover"] === true,
      "Cover files are public. Obtain explicit approval for this image first.",
    );
    const file = await stat(options.cover);
    requireValue(
      file.isFile() && file.size <= 25 * 1024 * 1024,
      "Cover must be an image file of at most 25 MB.",
    );
    const image = sharp(options.cover, { limitInputPixels: 50000000 });
    const info = await image.metadata();
    requireValue(
      ["jpeg", "png", "webp"].includes(info.format),
      "Expected a PNG, JPEG or WebP figure.",
    );
    // Strip source metadata. The layout, not a crop, fits long diagrams into the cover.
    const bytes = await image
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 95, smartSubsample: true })
      .toBuffer();
    meta.cover = "/covers/figures/" + slug + ".webp";
    meta.coverFit = "contain";
    files.set("public" + meta.cover, bytes);
  }
  const source = matter.stringify(body.trim() + "\n", meta);
  requireValue(
    matter(source).content.trim() === body.trim(),
    "Document cannot be serialized without loss.",
  );
  const id = kind + "/" + slug;
  files.set("content/" + id + ".mdx", Buffer.from(source));
  return { slug, id, files, visibility, featured, type };
}

// A bare checkout and a private index keep other changes out of the commit.
// No working tree, Markdown file, force push, or GitHub token is needed.
export async function pushNew(article, remote = repository) {
  const dir = await mkdtemp(join(tmpdir(), "xf-delivery-"));
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_OBJECT_DIRECTORY",
    "GIT_COMMON_DIR",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  ])
    delete env[key];
  const git = (args, input) =>
    execFileSync("git", args, {
      cwd: dir,
      env,
      input,
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 90000,
      encoding: "utf8",
    }).trim();
  try {
    git([
      "clone",
      "--quiet",
      "--bare",
      "--depth=1",
      "--branch",
      "main",
      "--single-branch",
      "--",
      remote,
      ".",
    ]);
    const base = git(["rev-parse", "HEAD"]);
    const { slug } = article;
    const paths = ["projects", "notes"].flatMap((k) => [
      "content/" + k + "/" + slug,
      "content/" + k + "/" + slug + ".mdx",
    ]);
    const collision = git([
      "ls-tree",
      "--name-only",
      base,
      "--",
      ...paths,
      ...article.files.keys(),
    ]);
    const legacy = git(["show", base + ":data/projects.ts"]);
    requireValue(
      !collision &&
        !new RegExp("\\bslug\\s*:\\s*['\"]" + slug + "['\"]").test(legacy),
      "A document, legacy project or figure already exists. No changes pushed.",
    );
    git(["read-tree", base]);
    for (const [name, data] of article.files) {
      const blob = git(["hash-object", "-w", "--stdin"], data);
      git(["update-index", "--add", "--cacheinfo", "100644", blob, name]);
    }
    const tree = git(["write-tree"]);
    const commit = git([
      "commit-tree",
      tree,
      "-p",
      base,
      "-m",
      "Add " + article.id,
    ]);
    git(["push", "origin", commit + ":refs/heads/main"]);
    return commit;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      help: { type: "boolean" },
      cover: { type: "string" },
      submit: { type: "string" },
      "allow-public-cover": { type: "boolean" },
    },
  });
  if (values.help) return console.log(usage);
  if (process.stdin.isTTY)
    throw Error("JSON input required on stdin. See --help.");
  let data = "";
  process.stdin.setEncoding("utf8");
  for await (const part of process.stdin) {
    data += part;
    requireValue(data.length <= 2000000, "Input too large.");
  }
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    throw Error("Expected one JSON object on stdin.");
  }
  const article = await prepare(input, values);
  const result = {
    document: article.id,
    visibility: article.visibility,
    featured: article.featured,
    files: [...article.files.keys()],
    studio: site + "/studio?doc=" + encodeURIComponent(article.id),
    ...(article.visibility === "public"
      ? { url: site + "/" + article.id }
      : {}),
  };
  if (values.submit === undefined) {
    console.log(JSON.stringify({ ...result, state: "validated_only" }));
    return;
  }
  const commit = await pushNew(article);
  console.log(
    JSON.stringify({
      ...result,
      state: "pushed_deployment_unverified",
      commit,
    }),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(
      error.cmd
        ? "Git operation failed. Check SSH, Git identity, remote main and submission status before retrying."
        : error.message,
    );
    process.exitCode = 1;
  });
}
