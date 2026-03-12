import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { sanitizeSftpPath } from "@/lib/paths";
import { errorResponse } from "@/lib/response";
import { renamePath } from "@/lib/sftp";

export const runtime = "nodejs";

const renameSchema = z.object({
  fromPath: z.string().min(1),
  toPath: z.string().min(1)
});

export async function PATCH(request: NextRequest) {
  try {
    const body = renameSchema.parse(await request.json());
    const fromPath = sanitizeSftpPath(body.fromPath);
    const toPath = sanitizeSftpPath(body.toPath);

    await renamePath(fromPath, toPath);

    return NextResponse.json({
      message: "Resource renamed successfully",
      fromPath,
      toPath
    });
  } catch (error) {
    return errorResponse(error);
  }
}
