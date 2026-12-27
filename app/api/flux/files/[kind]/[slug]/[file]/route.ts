import { getPublicContentBySlug } from "@/lib/content";
import { accepted, target } from "@/lib/flux-publish";
import { vault, requireProduction } from "@/lib/flux-store";
export const dynamic = "force-dynamic";
const missing = () =>
  new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
export async function GET(
  req: Request,
  { params }: { params: Promise<{ kind: string; slug: string; file: string }> },
) {
  try {
    requireProduction();
    const p = await params;
    const { kind, slug } = target(p);
    const file = p.file;
    const ext = /^[a-f0-9]{64}\.([a-z0-9]+)$/.exec(file)?.[1];
    if (!ext || !Object.hasOwn(accepted, ext)) return missing();
    const doc = getPublicContentBySlug(kind, slug);
    const url = "/api/flux/files/" + kind + "/" + slug + "/" + file;
    if (!doc || !(doc.meta.cover === url || doc.source.includes(url)))
      return missing();
    const blob = await vault.read("publications/" + file);
    if (!blob) return missing();
    const size = blob.bytes.length;
    const headers: Record<string, string> = {
      "Content-Type": accepted[ext],
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    };
    let start = 0,
      end = size - 1;
    const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": "bytes */" + size },
        });
      headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
    }
    headers["Content-Length"] = String(end - start + 1);
    const data = blob.bytes.subarray(start, end + 1);
    return new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(data);
          c.close();
        },
      }),
      { headers, status: range ? 206 : 200 },
    );
  } catch {
    return missing();
  }
}
