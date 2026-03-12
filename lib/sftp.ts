import { Readable } from "node:stream";

import Client from "ssh2-sftp-client";

import { env } from "@/lib/env";
import { ApiError } from "@/lib/errors";
import type { PreviewResponse, SftpListItem } from "@/types/sftp";

const CONNECTION_IDLE_MS = 60_000;

type ManagedClient = {
  client: Client;
  connected: boolean;
  lastUsedAt: number;
  idleTimer?: NodeJS.Timeout;
  connectPromise?: Promise<Client>;
};

const globalState = globalThis as typeof globalThis & {
  __sftpManagedClient?: ManagedClient;
};

function getManagedClient(): ManagedClient {
  if (!globalState.__sftpManagedClient) {
    globalState.__sftpManagedClient = {
      client: new Client(),
      connected: false,
      lastUsedAt: 0
    };
  }

  return globalState.__sftpManagedClient;
}

async function ensureConnected(): Promise<Client> {
  const managed = getManagedClient();

  if (managed.connected) {
    managed.lastUsedAt = Date.now();
    scheduleIdleDisconnect(managed);
    return managed.client;
  }

  if (!managed.connectPromise) {
    managed.connectPromise = managed.client
      .connect({
        host: env.SFTP_HOST,
        port: env.SFTP_PORT,
        username: env.SFTP_USER,
        password: env.SFTP_PASSWORD,
        readyTimeout: 15_000,
        retries: 2,
        retry_factor: 2,
        retry_minTimeout: 500
      })
      .then(() => {
        managed.connected = true;
        managed.lastUsedAt = Date.now();
        scheduleIdleDisconnect(managed);
        return managed.client;
      })
      .catch((_error: unknown) => {
        managed.connected = false;
        managed.connectPromise = undefined;
        throw new ApiError(500, "SFTP_CONNECTION_FAILED", "Unable to connect to the SFTP server.");
      });
  }

  const client = await managed.connectPromise;
  managed.connectPromise = undefined;
  return client;
}

function scheduleIdleDisconnect(managed: ManagedClient): void {
  if (managed.idleTimer) {
    clearTimeout(managed.idleTimer);
  }

  managed.idleTimer = setTimeout(async () => {
    const idleFor = Date.now() - managed.lastUsedAt;
    if (idleFor < CONNECTION_IDLE_MS) {
      return;
    }

    try {
      await managed.client.end();
    } catch {
      // Ignore close failures during idle cleanup.
    } finally {
      managed.connected = false;
      managed.connectPromise = undefined;
    }
  }, CONNECTION_IDLE_MS);
}

process.on("SIGTERM", async () => {
  const managed = globalState.__sftpManagedClient;
  if (!managed?.connected) {
    return;
  }

  try {
    await managed.client.end();
  } catch {
    // Ignore shutdown disconnect errors.
  }
});

export async function listDirectory(path: string): Promise<SftpListItem[]> {
  const client = await ensureConnected();
  const entries = await client.list(path);

  return entries.map((entry: {
    name: string;
    type: string;
    size: number;
    modifyTime: number;
    rights: { user: string; group: string; other: string };
  }) => ({
    name: entry.name,
    type: entry.type as SftpListItem["type"],
    size: entry.size,
    modifyTime: entry.modifyTime,
    rights: {
      user: entry.rights.user,
      group: entry.rights.group,
      other: entry.rights.other
    }
  }));
}

export async function statPath(path: string) {
  const client = await ensureConnected();
  return client.stat(path);
}

export async function exists(path: string): Promise<false | "d" | "-" | "l"> {
  const client = await ensureConnected();
  return client.exists(path);
}

export async function createReadStream(path: string): Promise<Readable> {
  const client = await ensureConnected();
  console.log(`[sftp-download] create stream ${path}`);
  return client.createReadStream(path) as Readable;
}

export async function createWriteStream(path: string) {
  const client = await ensureConnected();
  return client.createWriteStream(path);
}

export async function deletePath(path: string): Promise<void> {
  const client = await ensureConnected();
  const targetType = await client.exists(path);

  if (!targetType) {
    throw new ApiError(404, "NOT_FOUND", "Resource not found.");
  }

  if (targetType === "d") {
    await client.rmdir(path, false);
    return;
  }

  await client.delete(path);
}

export async function renamePath(fromPath: string, toPath: string): Promise<void> {
  const client = await ensureConnected();
  await client.rename(fromPath, toPath);
}

export async function createDirectory(path: string): Promise<void> {
  const client = await ensureConnected();
  const targetType = await client.exists(path);

  if (targetType) {
    throw new ApiError(409, "ALREADY_EXISTS", "A resource already exists at this path.");
  }

  await client.mkdir(path, false);
}

export async function uploadStream(remotePath: string, stream: NodeJS.ReadableStream): Promise<void> {
  const client = await ensureConnected();
  const writeStream = client.createWriteStream(remotePath);

  await new Promise<void>((resolve, reject) => {
    stream.pipe(writeStream);
    writeStream.on("finish", () => resolve());
    writeStream.on("error", reject);
    stream.on("error", reject);
  });
}

function isBufferLike(value: unknown): value is { type: "Buffer"; data: number[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    "data" in value &&
    (value as { type?: unknown }).type === "Buffer" &&
    Array.isArray((value as { data?: unknown }).data)
  );
}

function toNodeBuffer(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) {
    return value;
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value);
  }

  if (typeof value === "string") {
    return Buffer.from(value, "utf8");
  }

  if (isBufferLike(value)) {
    return Buffer.from(value.data);
  }

  throw new ApiError(500, "INVALID_PREVIEW_DATA", "Unable to normalize preview data.");
}

function toTextContent(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  return toNodeBuffer(value).toString("utf8");
}

export async function readPreview(path: string): Promise<PreviewResponse> {
  const client = await ensureConnected();
  const stats = await client.stat(path);
  const lowerPath = path.toLowerCase();
  const fileName = path.split("/").pop() ?? path;

  if (/\.(png|jpg|jpeg|gif|webp|svg)$/.test(lowerPath)) {
    const buffer = toNodeBuffer(await client.get(path, undefined, { encoding: null }));
    const ext = lowerPath.split(".").pop() ?? "png";

    return {
      kind: "image",
      path,
      name: fileName,
      mimeType: ext === "svg" ? "image/svg+xml" : `image/${ext === "jpg" ? "jpeg" : ext}`,
      size: stats.size,
      modifyTime: stats.modifyTime,
      dataUrl: `data:${ext === "svg" ? "image/svg+xml" : `image/${ext === "jpg" ? "jpeg" : ext}`};base64,${buffer.toString("base64")}`
    };
  }

  if (/\.(txt|md|json|js|ts|tsx|jsx|css|html|log|yml|yaml)$/.test(lowerPath)) {
    const content = toTextContent(await client.get(path, undefined, { encoding: "utf8" }));
    const kind = lowerPath.endsWith(".json") ? "json" : lowerPath.endsWith(".md") ? "markdown" : "text";

    return {
      kind,
      path,
      name: fileName,
      mimeType: kind === "json" ? "application/json" : kind === "markdown" ? "text/markdown" : "text/plain",
      size: stats.size,
      modifyTime: stats.modifyTime,
      content
    };
  }

  return {
    kind: "unsupported",
    path,
    name: fileName,
    mimeType: "application/octet-stream",
    size: stats.size,
    modifyTime: stats.modifyTime
  };
}
