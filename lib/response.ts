import { NextResponse } from "next/server";

import { ApiError, toApiError } from "@/lib/errors";

export function withErrorHandling<T>(handler: () => Promise<T>): Promise<T> {
  return handler();
}

export function errorResponse(error: unknown): NextResponse {
  const apiError = toApiError(error);

  return NextResponse.json(
    {
      error: apiError.code,
      message: apiError.message
    },
    { status: apiError.status }
  );
}

export function assertBody<T>(value: T | null | undefined, message: string): T {
  if (value == null) {
    throw new ApiError(400, "INVALID_BODY", message);
  }

  return value;
}
