import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import matter from "gray-matter";
import sharp from "sharp";
import { prepare, pushNew } from "./agent-publish.mjs";

const doc = {
  type: "Note",
  date: "2026-05-01",
  title: "校验稿",
  slug: "agent-test",
  visibility: "hidden",
  summary: "仅供测试",
  body: "## 进展\n\n示例内容",
};
const cover = "public/covers/robust-humanoid-action-delay.png";

test("reads stdin without a working copy or network for validation", () => {
  const result = JSON.parse(
    execFileSync(process.execPath, ["scripts/agent-publish.mjs"], {
      input: JSON.stringify(doc),
      encoding: "utf8",
    }),
  );
  assert.equal(result.state, "validated_only");
  assert.equal(result.url, undefined);
  assert.deepEqual(result.files, ["content/notes/agent-test.mdx"]);
});

test("visibility mismatches, malformed data, unsafe MDX and unapproved media stop before Git", async () => {
  await assert.rejects(prepare(doc, { submit: "public" }), /must match/);
  await assert.rejects(prepare(doc, { cover }), /public/);
  await assert.rejects(
    prepare({ ...doc, visibility: "locked" }, { cover }),
    /public/,
  );
  for (const bad of [
    { slug: "../oops" },
    { body: "{2+2}" },
    { featured: true },
    { date: "2026-02-30" },
    { visibility: "draft" },
    { tags: [false] },
    { links: { code: "no-url" } },
  ]) {
    await assert.rejects(prepare({ ...doc, ...bad }));
  }
});

test("article and cover land together on an isolated main; duplicates never overwrite", async (t) => {
  const temp = await mkdtemp(join(tmpdir(), "agent-test-"));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Test",
    GIT_COMMITTER_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.org",
    GIT_COMMITTER_EMAIL: "test@example.org",
  };
  const git = (args, input) =>
    execFileSync("git", args, {
      cwd: temp,
      input,
      env,
      encoding: "utf8",
    }).trim();
  git(["init", "--bare", "--initial-branch=main"]);
  const blob = git(["hash-object", "-w", "--stdin"], '[{slug:"existing"}]');
  git([
    "update-index",
    "--add",
    "--cacheinfo",
    "100644",
    blob,
    "data/projects.ts",
  ]);
  const base = git(["commit-tree", git(["write-tree"]), "-m", "Initial"]);
  git(["update-ref", "refs/heads/main", base]);
  const p = {
    ...doc,
    type: "Paper",
    status: "Preprint",
    year: "2026",
    date: undefined,
    featured: true,
    visibility: "public",
  };
  const article = await prepare(p, { submit: "public", cover });
  const src = await sharp(cover).metadata();
  const dst = await sharp(
    article.files.get("public/covers/figures/agent-test.webp"),
  ).metadata();
  assert.ok(Math.abs(src.width / src.height - dst.width / dst.height) < 0.01);
  const child = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import {prepare,pushNew} from "./scripts/agent-publish.mjs"; const {p,cover,temp}=JSON.parse(process.argv[1]);console.log(await pushNew(await prepare(p,{submit:"public",cover}),temp));',
      JSON.stringify({ p, cover, temp }),
    ],
    { env, encoding: "utf8" },
  ).trim();
  assert.equal(child, git(["rev-parse", "main"]));
  assert.equal(git(["rev-parse", "main^"]), base);
  const data = matter(
    git(["show", "main:content/projects/agent-test.mdx"]),
  ).data;
  assert.equal(data.cover, "/covers/figures/agent-test.webp");
  assert.equal(data.coverFit, "contain");
  assert.equal(data.featured, true);
  assert.equal(git(["cat-file", "-t", "main:public" + data.cover]), "blob");
  await assert.rejects(pushNew(await prepare(doc), temp), /already exists/);
  await assert.rejects(
    pushNew(await prepare({ ...doc, slug: "existing" }), temp),
    /already exists/,
  );
  assert.equal(git(["rev-parse", "main"]), child);
});
