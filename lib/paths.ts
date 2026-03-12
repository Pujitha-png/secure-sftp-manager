import path from "node:path";

import { ApiError } from "@/lib/errors";

const BASE_DIRECTORY = "/upload";

export function getBaseDirectory(): string {
  return BASE_DIRECTORY;
}

export function sanitizeSftpPath(input: string | null | undefined): string {
  if (!input) {
    throw new ApiError(400, "INVALID_PATH", "Path is required.");
  }

  const normalized = path.posix.normalize(input);

  if (!normalized.startsWith("/")) {
    throw new ApiError(400, "INVALID_PATH", "Path must be absolute.");
  }

  if (normalized.includes("..")) {
    throw new ApiError(400, "INVALID_PATH", "Path traversal is not allowed.");
  }

  if (normalized !== BASE_DIRECTORY && !normalized.startsWith(`${BASE_DIRECTORY}/`)) {
    throw new ApiError(403, "INVALID_SCOPE", "Path is outside the allowed base directory.");
  }

  return normalized;
}

export function joinRemotePath(directory: string, name: string): string {
  return sanitizeSftpPath(path.posix.join(directory, name));
}
