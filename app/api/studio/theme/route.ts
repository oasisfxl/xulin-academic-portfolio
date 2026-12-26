import fs from "node:fs/promises";
import { isAdminRequest } from "@/lib/admin-auth";
import { validTheme } from "@/lib/theme";
import { blobRevision } from "@/lib/content";
import { Conflict, writeRepositoryFile } from "@/lib/github-content";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
export async function POST(request: Request) {
  if (!(await isAdminRequest())) return new Response(null, { status: 401 });
  const { theme, base } = await request.json();
  if (!validTheme(theme)) return new Response(null, { status: 400 });
  const { mode, color, tinted, black } = theme;
  const file = "data/theme.json";
  const target = path.join(process.cwd(), file);
  const source = JSON.stringify({ mode, color, black, tinted }, null, 2) + "\n";
  try {
    const raw = await fs.readFile(target, "utf8");
    if (!isDeepStrictEqual(JSON.parse(raw), base)) throw new Conflict();
    if (process.env.NODE_ENV === "production")
      await writeRepositoryFile(
        file,
        source,
        "Update default appearance",
        blobRevision(raw),
      );
    else await fs.writeFile(target, source);
    return Response.json({ ok: true });
  } catch (e) {
    return new Response(null, { status: e instanceof Conflict ? 409 : 502 });
  }
}
