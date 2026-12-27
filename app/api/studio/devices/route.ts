import { getAdminSession } from "@/lib/admin-auth";
import {
  deviceAdmin,
  failure,
  insist,
  reply,
  requireProduction,
} from "@/lib/flux-store";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    // The Studio developer shortcut is not an identity for private storage.
    requireProduction();
    insist(await getAdminSession(), "仅限已登录的网站管理员", 401);
    insist(
      req.headers.get("origin") === new URL(req.url).origin &&
        req.headers.get("content-type") === "application/json",
      "不允许的来源",
      403,
    );
    const { action, label, id } = await req.json();
    return reply(await deviceAdmin(action, label, id));
  } catch (e) {
    return failure(e);
  }
}
