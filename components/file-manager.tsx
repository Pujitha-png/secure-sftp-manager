"use client";

import React, { Suspense, useEffect, useRef, useState, useTransition } from "react";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { DirectoryContents } from "@/components/directory-contents";
import { DirectoryTree } from "@/components/directory-tree";
import { PreviewPanel } from "@/components/preview-panel";
import { createDirectory, downloadFile, fetchDirectory, fetchPreview, removePath, renameResource, uploadFile } from "@/lib/api";
import type { PreviewResponse, SftpListItem } from "@/types/sftp";

interface FileManagerProps {
  initialPath: string;
  initialItems: SftpListItem[];
}

function FileListSkeleton() {
  return (
    <div className="grid gap-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-2xl bg-white/60" />
      ))}
    </div>
  );
}

export function FileManager({ initialPath, initialItems }: FileManagerProps) {
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [items, setItems] = useState(initialItems);
  const [rootItems, setRootItems] = useState(initialItems);
  const [directoryPromise, setDirectoryPromise] = useState<Promise<SftpListItem[]>>(Promise.resolve(initialItems));
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [activeDownloadPath, setActiveDownloadPath] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const downloadAbortRef = useRef<AbortController | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const refreshDirectory = (path: string) => {
    setError(null);
    setCurrentPath(path);
    const nextPromise = fetchDirectory(path);
    startTransition(() => {
      setDirectoryPromise(nextPromise);
    });

    nextPromise
      .then((nextItems) => {
        setItems(nextItems);
        if (path === initialPath) {
          setRootItems(nextItems);
        }
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load directory.");
      });
  };

  useEffect(() => {
    setItems(initialItems);
    setRootItems(initialItems);
    setCurrentPath(initialPath);
    setDirectoryPromise(Promise.resolve(initialItems));
  }, [initialItems, initialPath]);

  useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
    };
  }, []);

  const handleDelete = async (path: string) => {
    try {
      await removePath(path);
      refreshDirectory(currentPath);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Delete failed.");
    }
  };

  const handleRename = async (path: string, currentName: string) => {
    const nextName = window.prompt("Enter a new name", currentName);
    if (!nextName || nextName === currentName) {
      return;
    }

    const parentPath = path.split("/").slice(0, -1).join("/") || "/upload";
    try {
      await renameResource(path, `${parentPath}/${nextName}`);
      refreshDirectory(currentPath);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Rename failed.");
    }
  };

  const handlePreview = async (path: string) => {
    try {
      const nextPreview = await fetchPreview(path);
      setPreview(nextPreview);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Preview failed.");
    }
  };

  const handleCreateDirectory = async () => {
    const folderName = window.prompt("Enter folder name");
    if (!folderName) {
      return;
    }

    const trimmed = folderName.trim();
    if (!trimmed) {
      return;
    }

    try {
      await createDirectory(`${currentPath.replace(/\/$/, "")}/${trimmed}`);
      refreshDirectory(currentPath);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Create folder failed.");
    }
  };

  const handleDownload = async (path: string) => {
    if (activeDownloadPath === path) {
      downloadAbortRef.current?.abort();
      return;
    }

    downloadAbortRef.current?.abort();

    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setActiveDownloadPath(path);
    setDownloadProgress(0);
    setError(null);

    try {
      await downloadFile(path, controller.signal, setDownloadProgress);
    } catch (requestError) {
      if (!(requestError instanceof DOMException && requestError.name === "AbortError")) {
        setError(requestError instanceof Error ? requestError.message : "Download failed.");
      }
    } finally {
      if (downloadAbortRef.current === controller) {
        downloadAbortRef.current = null;
      }
      setActiveDownloadPath(null);
      setDownloadProgress(null);
    }
  };

  const cancelDownload = () => {
    downloadAbortRef.current?.abort();
  };

  const handleUpload: React.ChangeEventHandler<HTMLInputElement> = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setUploadProgress(0);
      await uploadFile(currentPath, file, setUploadProgress);
      setUploadProgress(null);
      refreshDirectory(currentPath);
      event.target.value = "";
    } catch (requestError) {
      setUploadProgress(null);
      setError(requestError instanceof Error ? requestError.message : "Upload failed.");
    }
  };

  const openUploadPicker = () => {
    uploadInputRef.current?.click();
  };

  return (
    <div className="mx-auto min-h-screen max-w-[1320px] px-4 py-8 md:px-8">
      <header className="hero-panel mb-8 rounded-3xl px-6 py-7 md:px-8 md:py-8">
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.36em] text-[var(--ink)]">Secure browser SFTP</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">Production-ready file operations with streamed transfers</h1>
          </div>
          <div className="rounded-2xl border border-[var(--line-glow)] bg-white/65 px-4 py-3 text-sm text-[var(--ink)]">
            <p>{items.length} items in view</p>
            <p className="mt-1 font-medium">{currentPath}</p>
          </div>
        </div>
      </header>

      <Breadcrumbs path={currentPath} onNavigate={refreshDirectory} />

      {error && <p className="mt-4 rounded-2xl border border-red-200 bg-red-50/95 px-4 py-3 text-sm text-[var(--danger)]">{error}</p>}

      {uploadProgress !== null && (
        <div className="mt-4 panel rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span>Uploading...</span>
            <span>{uploadProgress}%</span>
          </div>
          <progress className="h-3 w-full" value={uploadProgress} max={100} data-test-id="upload-progress-bar" />
        </div>
      )}

      {activeDownloadPath && (
        <div className="mt-4 panel rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span>Downloading {activeDownloadPath.split("/").pop()}</span>
            <button type="button" className="ghost-btn px-3 py-1" onClick={cancelDownload}>
              Cancel
            </button>
          </div>
          {downloadProgress !== null ? (
            <progress className="h-3 w-full" value={downloadProgress} max={100} />
          ) : (
            <p className="text-sm text-[var(--muted)]">Preparing streamed download...</p>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)_360px]">
        <DirectoryTree rootPath={initialPath} currentPath={currentPath} rootItems={rootItems} onNavigate={refreshDirectory} />

        <main className="panel rounded-3xl p-5" data-test-id="file-list-view">
          <div className="mb-5 flex items-center justify-between border-b border-[var(--border)] pb-4">
            <div>
              <h2 className="text-xl font-semibold">Directory contents</h2>
              <p className="text-sm text-[var(--muted)]">{currentPath}</p>
            </div>
            <div className="flex items-center gap-3">
              {isPending && <span className="text-sm text-[var(--muted)]">Loading...</span>}
              <button type="button" className="ghost-btn px-4 py-2 text-sm" onClick={handleCreateDirectory}>
                New folder
              </button>
              <button
                type="button"
                className="pill-btn inline-flex items-center px-4 py-2 text-sm"
                onClick={openUploadPicker}
              >
                Upload
              </button>
              <input ref={uploadInputRef} type="file" className="hidden" onChange={handleUpload} />
            </div>
          </div>

          <Suspense fallback={<FileListSkeleton />}>
            <DirectoryContents
              promise={directoryPromise}
              currentPath={currentPath}
              onPreview={handlePreview}
              onDownload={handleDownload}
              onCancelDownload={cancelDownload}
              onNavigate={refreshDirectory}
              onRename={handleRename}
              onDelete={handleDelete}
              activeDownloadPath={activeDownloadPath}
            />
          </Suspense>
        </main>

        <PreviewPanel preview={preview} onClose={() => setPreview(null)} />
      </div>
    </div>
  );
}
