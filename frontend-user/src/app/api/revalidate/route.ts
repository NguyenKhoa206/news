import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const EXPECTED_SECRET = process.env.REVALIDATE_SECRET || "newsup_revalidate_secret_2026";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    secret?: string;
    tags?: string[];
    paths?: string[];
  };

  const providedSecret = req.headers.get("x-revalidate-secret") || body.secret || "";
  if (EXPECTED_SECRET && providedSecret !== EXPECTED_SECRET) {
    return NextResponse.json({ message: "Invalid revalidation secret." }, { status: 401 });
  }

  const tags = Array.isArray(body.tags) && body.tags.length > 0 ? body.tags : ["portal"];
  const paths = Array.isArray(body.paths) ? body.paths : [];

  for (const tag of tags) {
    if (typeof tag === "string" && tag.trim() !== "") {
      revalidateTag(tag.trim(), { expire: 0 });
    }
  }

  for (const path of paths) {
    if (typeof path === "string" && path.startsWith("/")) {
      revalidatePath(path, path === "/" ? "layout" : "page");
    }
  }

  return NextResponse.json({
    revalidated: true,
    tags,
    paths,
    now: Date.now(),
  });
}
