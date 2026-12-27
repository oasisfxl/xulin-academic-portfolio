import {
  vault,
  writeJSON,
  readJSON,
  digest,
  insist,
  FluxError,
} from "./flux-store";
type Parts = { parts: string[] };
export type Input = Record<string, unknown>;
const keyPattern = /^[0-9a-f]{64}$/;
export function parts(input: Input) {
  const chunks = input.parts;
  insist(
    Array.isArray(chunks) &&
      chunks.length > 0 &&
      chunks.length <= 16 &&
      chunks.every((x) => typeof x === "string" && keyPattern.test(x)),
    "无效的分片",
  );
  return chunks as string[];
}
export async function assemble(input: Input, folder: string) {
  const buffers: Buffer[] = [];
  for (const hash of parts(input)) {
    const part = await vault.read(folder + hash);
    insist(
      part && digest(part.bytes) === hash,
      "附件尚未同步完成，请重试",
      409,
    );
    buffers.push(part.bytes);
  }
  return Buffer.concat(buffers);
}
// Test clients exercise the same protocol but never see the library or the publisher.
export async function probeAction(input: Input) {
  const { run, operation, ...rest } = input;
  insist(typeof run === "string" && /^[a-f0-9-]{36}$/.test(run));
  if (operation === "finish") {
    await vault.clearProbe(run);
    return { ok: true };
  }
  insist(
    typeof operation === "string" &&
      ["index", "part", "save", "read", "download"].includes(operation),
  );
  return privateAction({ ...rest, action: operation }, "probes/" + run + "/");
}
export async function privateAction(input: Input, root = "") {
  const { action, id, revision } = input;
  if (action === "index") return { items: await vault.scan(root + "drafts/") };
  if (action === "part" || action === "stage") {
    const { data } = input;
    insist(
      typeof data === "string" &&
        data.length <= 2000000 &&
        /^[A-Za-z0-9+/]+=*$/.test(data),
      "无效的分片",
    );
    const bytes = Buffer.from(data, "base64");
    const hash = digest(bytes);
    const path = root + (action === "stage" ? "release/" : "parts/") + hash;
    if (!(await vault.read(path))) {
      try {
        await vault.write(path, bytes, null);
      } catch (err) {
        if (!(
          err instanceof FluxError &&
          err.status === 409 &&
          (await vault.read(path))
        ))
          throw err;
      }
    }
    return { hash };
  }
  if (action === "download") {
    const { hash } = input;
    insist(typeof hash === "string" && keyPattern.test(hash));
    const chunk = await vault.read(root + "parts/" + hash);
    insist(
      chunk && digest(chunk.bytes) === hash,
      "私稿分片不完整，请重试",
      409,
    );
    return { data: chunk.bytes.toString("base64") };
  }
  insist(typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id));
  const key = root + "drafts/" + id;
  if (action === "read") {
    const row = await readJSON<Parts>(key);
    insist(row, "找不到私稿", 404);
    return { rev: row.rev, parts: row.value.parts };
  }
  insist(action === "save");
  insist(
    revision === null ||
      (typeof revision === "string" && /^[a-z0-9_-]{1,160}$/i.test(revision)),
  );
  const files = parts(input);
  // A missing chunk must never replace a good manifest.
  await assemble(input, root + "parts/");
  const prev = await readJSON<Parts>(key);
  if (prev && JSON.stringify(files) === JSON.stringify(prev.value.parts))
    return { rev: prev.rev };
  insist((prev?.rev ?? null) === revision, "另一台设备已保存新版本", 409);
  return { rev: await writeJSON(key, { parts: files }, revision) };
}
