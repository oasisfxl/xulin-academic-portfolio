import {
  authorize,
  insist,
  failure,
  reply,
  requireProduction,
} from "@/lib/flux-store";
import { catalog, publication } from "@/lib/flux-publish";
import { privateAction, probeAction } from "@/lib/flux-sync";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request) {
  try {
    requireProduction();
    insist(
      req.headers.get("content-type")?.split(";")[0] === "application/json",
    );
    const { action, ...args } = await req.json();
    const device = await authorize(req, action === "pair");
    if (action === "pair" || action === "status") return reply(device);
    if (action === "probe") return reply(await probeAction(args));
    if (action === "catalog") return reply(await catalog(args));
    if (action === "publish" || action === "withdraw")
      return reply(await publication({ ...args, action }));
    return reply(await privateAction({ ...args, action }));
  } catch (e) {
    return failure(e);
  }
}
