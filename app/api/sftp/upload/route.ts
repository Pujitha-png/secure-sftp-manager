import { Readable } from "node:stream";

import Busboy from "busboy";
import { NextRequest, NextResponse } from "next/server";

import { ApiError } from "@/lib/errors";
import { joinRemotePath, sanitizeSftpPath } from "@/lib/paths";
import { errorResponse } from "@/lib/response";
import { uploadStream } from "@/lib/sftp";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      throw new ApiError(400, "INVALID_CONTENT_TYPE", "Content type must be multipart/form-data.");
    }

    const busboy = Busboy({
      headers: {
        "content-type": contentType
      },
      limits: {
        fileSize: MAX_UPLOAD_BYTES,
        files: 1,
        fields: 5
      }
    });

    const webStream = request.body;
    if (!webStream) {
      throw new ApiError(400, "INVALID_BODY", "Request body is required.");
    }

    const nodeStream = Readable.fromWeb(webStream as never);

    const result = await new Promise<{ filePath: string }>((resolve, reject) => {
      let destinationPath = "";
      let uploadedFileName = "";
      let settled = false;
      let uploadPromise: Promise<void> | null = null;

      const fail = (error: unknown) => {
        if (settled) {
          return;
        }
        settled = true;
        reject(error);
      };

      busboy.on("field", (name, value) => {
        if (name === "path") {
          destinationPath = sanitizeSftpPath(value);
        }
      });

      busboy.on("file", (_name, file, info) => {
        uploadedFileName = info.filename;
        const remoteFilePath = joinRemotePath(destinationPath || "/upload", info.filename);

        file.on("limit", () => {
          fail(new ApiError(413, "PAYLOAD_TOO_LARGE", "File exceeds the upload limit."));
          file.resume();
        });

        uploadPromise = uploadStream(remoteFilePath, file)
          .then(() => undefined)
          .catch(fail);
      });

      busboy.on("error", fail);
      busboy.on("finish", async () => {
        try {
          if (!destinationPath) {
            throw new ApiError(400, "INVALID_PATH", "Destination path is required.");
          }

          if (!uploadedFileName || !uploadPromise) {
            throw new ApiError(400, "INVALID_FILE", "A file is required.");
          }

          await uploadPromise;
          if (!settled) {
            settled = true;
            resolve({ filePath: joinRemotePath(destinationPath, uploadedFileName) });
          }
        } catch (error) {
          fail(error);
        }
      });

      nodeStream.on("error", fail);
      nodeStream.pipe(busboy);
    });

    return NextResponse.json(
      {
        message: "File uploaded successfully",
        filePath: result.filePath
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
