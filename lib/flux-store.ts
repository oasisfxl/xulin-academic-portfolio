import { BlobPreconditionFailedError, get, list, put, del } from "@vercel/blob";
import { getVercelOidcToken } from "@vercel/oidc";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export class FluxError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function insist(
  test: unknown,
  message = "请求格式有误",
  status = 400,
): asserts test {
  if (!test) throw new FluxError(status, message);
}
export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export function failure(error: unknown) {
  if (error instanceof FluxError)
    return reply({ error: error.message }, error.status);
  return reply({ error: "云端暂时不可用，请检查私有存储和网站授权。" }, 503);
}
export function requireProduction() {
  insist(
    process.env.NODE_ENV === "production" &&
      process.env.VERCEL_ENV === "production",
    "仅正式站点提供连接",
    403,
  );
}
// Never fall back to the public uploader's token. Obtain the refreshed
// workload identity per operation rather than capturing it at build time.
async function config() {
  requireProduction();
  const storeId = process.env.BLOB_STORE_ID?.trim();
  insist(
    storeId && /^(?:store_)?[A-Za-z0-9]+$/.test(storeId),
    "请检查 Production 的 BLOB_STORE_ID 绑定",
    503,
  );
  const oidcToken = await getVercelOidcToken().catch(() => "");
  insist(oidcToken.trim(), "无法获取正式环境的 Vercel OIDC 身份", 503);
  return { storeId, oidcToken, access: "private" as const };
}
export const digest = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex");
export const random = () => randomBytes(32).toString("base64url");
const prefix = "flux/v1/";
const etag = (v: string) => v.replace(/^"|"$/g, "");
export const vault = {
  async clearProbe(run: string) {
    insist(/^[a-f0-9-]{36}$/.test(run));
    const folder = "probes/" + run + "/";
    const paths = await vault.scan(folder);
    if (paths.length)
      await del(
        paths.map((x) => prefix + folder + x.path),
        await config(),
      );
  },
  async scan(folder: string) {
    const blobs: { path: string; rev: string }[] = [];
    let cursor: string | undefined;
    do {
      const res = await list({
        ...(await config()),
        prefix: prefix + folder,
        cursor,
      });
      for (const b of res.blobs) {
        insist(
          new URL(b.url).hostname.endsWith(".private.blob.vercel-storage.com"),
          "Flux 必须连接 Private 存储",
          503,
        );
        blobs.push({
          path: b.pathname.slice(prefix.length + folder.length),
          rev: etag(b.etag),
        });
      }
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    return blobs;
  },
  async read(path: string) {
    const result = await get(prefix + path, {
      ...(await config()),
      useCache: false,
    });
    if (!result) return null;
    insist(
      result.statusCode === 200 && result.blob.etag,
      "读取云端版本失败",
      503,
    );
    return {
      rev: etag(result.blob.etag),
      bytes: Buffer.from(await new Response(result.stream).arrayBuffer()),
    };
  },
  async write(path: string, data: Buffer, revision: string | null) {
    try {
      const result = await put(prefix + path, data, {
        ...(await config()),
        contentType: "application/octet-stream",
        addRandomSuffix: false,
        allowOverwrite: revision !== null,
        ...(revision ? { ifMatch: revision } : {}),
      });
      insist(
        result.etag &&
          new URL(result.url).hostname.endsWith(
            ".private.blob.vercel-storage.com",
          ),
        "存储配置不正确",
        503,
      );
      return etag(result.etag);
    } catch (e) {
      if (
        e instanceof BlobPreconditionFailedError ||
        (e instanceof Error && /already exists|precondition/i.test(e.message))
      )
        throw new FluxError(409, "云端内容发生变化，请重新同步");
      throw e;
    }
  },
};
export async function readJSON<T>(key: string) {
  const obj = await vault.read(key);
  return obj
    ? { rev: obj.rev, value: JSON.parse(obj.bytes.toString()) as T }
    : null;
}
export function writeJSON(
  key: string,
  value: unknown,
  rev: string | null = null,
) {
  return vault.write(key, Buffer.from(JSON.stringify(value)), rev);
}
type Device = {
  label: string;
  expires: number;
  state: "issued" | "active" | "revoked";
  proof: string;
};
const devices = "devices/";
export async function deviceAdmin(action: string, label: string, id: string) {
  if (action === "issue") {
    insist(label === "Mac" || label === "iPhone");
    const secret = random(),
      id = randomBytes(12).toString("hex");
    await writeJSON(devices + id, {
      label,
      expires: Date.now() + 600000,
      state: "issued",
      proof: digest(secret),
    });
    return { code: id + "." + secret };
  }
  if (action === "revoke") {
    insist(/^[0-9a-f]{24}$/.test(id));
    const item = await readJSON<Device>(devices + id);
    insist(item, "未找到设备", 404);
    await writeJSON(
      devices + id,
      { ...item.value, state: "revoked", proof: "" },
      item.rev,
    );
  } else insist(action === "list");
  const rows = await vault.scan(devices);
  const all = await Promise.all(
    rows.map(async ({ path }) => {
      const device = (await readJSON<Device>(devices + path))?.value;
      if (!device || device.expires < Date.now() || device.state === "revoked")
        return null;
      return {
        id: path,
        label: device.label,
        expires: device.expires,
        state: device.state,
      };
    }),
  );
  return { devices: all.filter(Boolean) };
}
export async function authorize(request: Request, pair: boolean) {
  const match = /^Bearer ([a-f0-9]{24})\.([\w-]{43})$/.exec(
    request.headers.get("authorization") || "",
  );
  const msg = "授权无效或已过期，请在网站的 Flux 设备管理页重新配对";
  insist(match, msg, 401);
  const [, id, secret] = match;
  const key = devices + id;
  const device = await readJSON<Device>(key);
  insist(
    device &&
      device.value.expires > Date.now() &&
      device.value.state === (pair ? "issued" : "active") &&
      device.value.proof.length === 64 &&
      timingSafeEqual(
        Buffer.from(device.value.proof),
        Buffer.from(digest(secret)),
      ),
    msg,
    401,
  );
  if (!pair) return { label: device.value.label };
  const token = random();
  await writeJSON(
    key,
    {
      ...device.value,
      state: "active",
      expires: Date.now() + 90 * 86400000,
      proof: digest(token),
    },
    device.rev,
  );
  return { token: id + "." + token };
}
