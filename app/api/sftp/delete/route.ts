import { NextRequest, NextResponse } from "next/server";

import { sanitizeSftpPath } from "@/lib/paths";
import { errorResponse } from "@/lib/response";
import { deletePath } from "@/lib/sftp";

export const runtime = "nodejs";

export async function DELETE(request: NextRequest) {
  try {
    const path = sanitizeSftpPath(request.nextUrl.searchParams.get("path"));
    await deletePath(path);

    return NextResponse.json({
      message: "Resource deleted successfully",
      path
    });
  } catch (error) {
    return errorResponse(error);
  }
}
