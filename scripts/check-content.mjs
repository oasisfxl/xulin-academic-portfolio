import fs from "node:fs";
import { parse } from "yaml";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { checkMarkup, safeUrl } from "../lib/publication.mjs";

let checked = 0;
for (const kind of ["notes", "projects"]) {
  const slugs = new Set();
  for (const item of fs.readdirSync("content/" + kind, {
    withFileTypes: true,
  })) {
    const file =
      "content/" +
      kind +
      "/" +
      item.name +
      (item.isDirectory() ? "/index.mdx" : "");
    if (!file.endsWith(".mdx") || !fs.existsSync(file)) continue;
    try {
      const slug = item.name.replace(/\.mdx$/, "");
      if (slugs.has(slug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
        throw Error("Duplicate or invalid slug");
      slugs.add(slug);
      const raw = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      const header = raw.match(/^---\n([\s\S]*?)\n---\n/);
      if (!header) throw Error("Missing YAML");
      const meta = parse(header[1], { maxAliasCount: 0 });
      const body = raw.slice(header[0].length).trim();
      if (!meta.title?.trim() || !meta.summary?.trim() || !body)
        throw Error("Missing title, summary or body");
      if (!["public", "locked", "hidden"].includes(meta.visibility))
        throw Error("Missing or invalid visibility");
      if (meta.featured != null && typeof meta.featured !== "boolean")
        throw Error("featured must be boolean");
      if (![meta.cover, ...Object.values(meta.links || {})].every(safeUrl))
        throw Error("Invalid link");
      await compile(body, { remarkPlugins: [remarkGfm, checkMarkup] });
      checked++;
    } catch (e) {
      console.error(file + ": " + e.message);
      process.exitCode = 1;
    }
  }
}
console.log(checked + " documents checked.");
