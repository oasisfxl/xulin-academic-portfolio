import fs from "node:fs";
import path from "node:path";

const paper = process.argv[2] === "papers";
const kind = paper ? "projects" : process.argv[2];
const slug = process.argv[3];

if (
  !["notes", "projects"].includes(kind) ||
  !slug ||
  !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
) {
  console.error("Usage: npm run new:note -- my-slug");
  console.error("   or: npm run new:project-doc -- my-project-slug");
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const targetDir = path.join(process.cwd(), "content", kind);
const targetFile = path.join(targetDir, `${slug}.mdx`);

if (
  ["notes", "projects"].some((folder) =>
    [".mdx", "/index.mdx"].some((suffix) =>
      fs.existsSync(path.join("content", folder, slug + suffix)),
    ),
  )
) {
  console.error(`Content already exists: ${targetFile}`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

const title = slug
  .split("-")
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join(" ");

const frontmatter =
  kind === "notes"
    ? `---
title: "${title}"
subtitle: "Short subtitle"
summary: "One short summary."
date: "${today}"
updated: "${today}"
visibility: "hidden"
featured: false
tags:
  - Robot Learning
---

## Main Idea

Write the note here.
`
    : `---
title: "${title}"
subtitle: "Short subtitle"
summary: "One short public summary."
year: "${today.slice(0, 4)}"
type: "${paper ? "Paper" : "Project"}"
status: "${paper ? "Preprint" : "In Progress"}"
visibility: "hidden"
featured: false
tags:
  - Robot Learning
---

## Overview

Write the project document here.
`;

fs.writeFileSync(targetFile, frontmatter, { encoding: "utf8", flag: "wx" });
console.log(`Created ${targetFile}`);
