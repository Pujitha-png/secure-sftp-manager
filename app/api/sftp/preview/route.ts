import { NextRequest, NextResponse } from "next/server";

import { sanitizeSftpPath } from "@/lib/paths";
import { errorResponse } from "@/lib/response";
import { readPreview } from "@/lib/sftp";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const path = sanitizeSftpPath(request.nextUrl.searchParams.get("path"));
    const preview = await readPreview(path);
    return NextResponse.json(preview);
  } catch (error) {
    return errorResponse(error);
  }
}
