import { basename } from "node:path";
import { Readable } from "node:stream";

import { NextRequest } from "next/server";

import { sanitizeSftpPath } from "@/lib/paths";
import { errorResponse } from "@/lib/response";
import { createReadStream, statPath } from "@/lib/sftp";

export const runtime = "nodejs";

function toWebStream(stream: Readable): ReadableStream<Uint8Array> {
  return Readable.toWeb(stream) as ReadableStream<Uint8Array>;
}

export async function GET(request: NextRequest) {
  try {
    const path = sanitizeSftpPath(request.nextUrl.searchParams.get("path"));
    const stats = await statPath(path);
    const stream = await createReadStream(path);

    const closeStream = () => {
      if (!stream.destroyed) {
        console.log(`[sftp-download] destroy stream ${path}`);
        stream.destroy();
      }
    };

    request.signal.addEventListener("abort", closeStream);
    stream.on("close", () => console.log(`[sftp-download] close stream ${path}`));
    stream.on("end", () => console.log(`[sftp-download] end stream ${path}`));
    stream.on("error", () => closeStream());

    return new Response(toWebStream(stream), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${basename(path)}"`,
        "Content-Length": String(stats.size)
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}
