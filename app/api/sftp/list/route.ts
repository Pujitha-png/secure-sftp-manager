import { NextRequest, NextResponse } from "next/server";

import { errorResponse } from "@/lib/response";
import { sanitizeSftpPath } from "@/lib/paths";
import { listDirectory } from "@/lib/sftp";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const path = sanitizeSftpPath(request.nextUrl.searchParams.get("path"));
    const items = await listDirectory(path);
    return NextResponse.json(items);
  } catch (error) {
    return errorResponse(error);
  }
}
