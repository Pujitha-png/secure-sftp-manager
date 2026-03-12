import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { sanitizeSftpPath } from "@/lib/paths";
import { errorResponse } from "@/lib/response";
import { createDirectory } from "@/lib/sftp";

export const runtime = "nodejs";

const mkdirSchema = z.object({
  path: z.string().min(1)
});

export async function POST(request: NextRequest) {
  try {
    const body = mkdirSchema.parse(await request.json());
    const path = sanitizeSftpPath(body.path);

    await createDirectory(path);

    return NextResponse.json(
      {
        message: "Directory created successfully",
        path
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
