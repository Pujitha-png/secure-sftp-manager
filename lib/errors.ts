export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  const candidate = error as { code?: number | string; message?: string } | undefined;
  const code = String(candidate?.code ?? "UNKNOWN");

  if (code === "2" || code === "ENOENT" || code === "NO_SUCH_FILE") {
    return new ApiError(404, "NOT_FOUND", "Resource not found.");
  }

  if (code === "3" || code === "EACCES" || code === "PERMISSION_DENIED") {
    return new ApiError(403, "FORBIDDEN", "Permission denied.");
  }

  if (code === "PAYLOAD_TOO_LARGE") {
    return new ApiError(413, "PAYLOAD_TOO_LARGE", "File exceeds the upload limit.");
  }

  return new ApiError(500, "INTERNAL_SERVER_ERROR", "Unable to complete the SFTP operation.");
}
