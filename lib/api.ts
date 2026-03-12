import type { PreviewResponse, SftpListItem } from "@/types/sftp";

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: "Request failed" }));
    throw new Error(payload.message ?? "Request failed");
  }

  return response.json() as Promise<T>;
}

export async function fetchDirectory(path: string): Promise<SftpListItem[]> {
  const response = await fetch(`/api/sftp/list?path=${encodeURIComponent(path)}`, {
    cache: "no-store"
  });

  return parseJson<SftpListItem[]>(response);
}

export async function fetchPreview(path: string): Promise<PreviewResponse> {
  const response = await fetch(`/api/sftp/preview?path=${encodeURIComponent(path)}`, {
    cache: "no-store"
  });

  return parseJson<PreviewResponse>(response);
}

export async function removePath(path: string): Promise<void> {
  const response = await fetch(`/api/sftp/delete?path=${encodeURIComponent(path)}`, {
    method: "DELETE"
  });

  await parseJson(response);
}

export async function renameResource(fromPath: string, toPath: string): Promise<void> {
  const response = await fetch("/api/sftp/rename", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ fromPath, toPath })
  });

  await parseJson(response);
}

export async function createDirectory(path: string): Promise<void> {
  const response = await fetch("/api/sftp/mkdir", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ path })
  });

  await parseJson(response);
}

function getDownloadFilename(path: string, response: Response): string {
  const disposition = response.headers.get("content-disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/i);
  return match?.[1] ?? path.split("/").pop() ?? "download.bin";
}

export async function downloadFile(
  path: string,
  signal: AbortSignal,
  onProgress?: (progress: number | null) => void
): Promise<void> {
  const response = await fetch(`/api/sftp/download?path=${encodeURIComponent(path)}`, {
    method: "GET",
    signal,
    cache: "no-store"
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: "Download failed" }));
    throw new Error(payload.message ?? "Download failed");
  }

  const totalBytes = Number(response.headers.get("content-length") ?? 0);
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Download stream is not available.");
  }

  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    if (value) {
      chunks.push(value);
      receivedBytes += value.byteLength;
      onProgress?.(totalBytes > 0 ? Math.round((receivedBytes / totalBytes) * 100) : null);
    }
  }

  const blob = new Blob(
    chunks.map((chunk) => new Uint8Array(chunk)),
    {
      type: response.headers.get("content-type") ?? "application/octet-stream"
    }
  );

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = getDownloadFilename(path, response);
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

export function uploadFile(path: string, file: File, onProgress: (progress: number) => void): Promise<{ filePath: string }> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("path", path);
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/sftp/upload");

    xhr.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) {
        return;
      }

      onProgress(Math.round((event.loaded / event.total) * 100));
    });

    xhr.addEventListener("load", () => {
      try {
        const payload = JSON.parse(xhr.responseText) as { filePath: string; message?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ filePath: payload.filePath });
          return;
        }

        reject(new Error(payload.message ?? "Upload failed"));
      } catch {
        reject(new Error("Upload failed"));
      }
    });

    xhr.addEventListener("error", () => reject(new Error("Network error during upload.")));
    xhr.send(formData);
  });
}
