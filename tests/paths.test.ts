import { describe, expect, it } from "vitest";

import { sanitizeSftpPath } from "@/lib/paths";

describe("sanitizeSftpPath", () => {
  it("accepts the base upload directory", () => {
    expect(sanitizeSftpPath("/upload")).toBe("/upload");
  });

  it("rejects traversal attempts", () => {
    expect(() => sanitizeSftpPath("/upload/../../etc/passwd")).toThrowError();
  });

  it("rejects paths outside the allowed scope", () => {
    expect(() => sanitizeSftpPath("/tmp/file.txt")).toThrowError();
  });
});
