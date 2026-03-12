"use client";

import React, { use } from "react";

import type { SftpListItem } from "@/types/sftp";

interface DirectoryContentsProps {
  promise: Promise<SftpListItem[]>;
  currentPath: string;
  onNavigate: (path: string) => void;
  onPreview: (path: string) => void;
  onDownload: (path: string) => void;
  onCancelDownload: () => void;
  onRename: (path: string, currentName: string) => void;
  onDelete: (path: string) => void;
  activeDownloadPath: string | null;
}

export function DirectoryContents({
  promise,
  currentPath,
  onNavigate,
  onPreview,
  onDownload,
  onCancelDownload,
  onRename,
  onDelete,
  activeDownloadPath
}: DirectoryContentsProps) {
  const items = use(promise);

  return (
    <div className="grid gap-3">
      {items.map((item) => {
        const itemPath = `${currentPath.replace(/\/$/, "")}/${item.name}`;
        const isDirectory = item.type === "d";
        return (
          <article
            key={itemPath}
            className="animate-fade-up rounded-2xl border border-[var(--border)] bg-white/74 p-4 shadow-[0_14px_30px_rgba(40,33,24,0.09)]"
            data-test-id={isDirectory ? "dir-item" : "file-item"}
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <button
                  type="button"
                  className="text-left text-lg font-medium tracking-tight hover:text-[var(--accent)]"
                  onClick={() => (isDirectory ? onNavigate(itemPath) : onPreview(itemPath))}
                >
                  {item.name}
                </button>
                <p className="text-sm text-[var(--muted)]">
                  {isDirectory ? "Directory" : `${item.size} bytes`} • Updated {new Date(item.modifyTime).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!isDirectory && (
                  <button
                    type="button"
                    className="ghost-btn px-3 py-2 text-sm"
                    onClick={() => onPreview(itemPath)}
                  >
                    Preview
                  </button>
                )}
                {!isDirectory && (
                  <button
                    type="button"
                    className={`px-3 py-2 text-sm ${activeDownloadPath === itemPath ? "pill-btn" : "ghost-btn"}`}
                    onClick={() => (activeDownloadPath === itemPath ? onCancelDownload() : onDownload(itemPath))}
                  >
                    {activeDownloadPath === itemPath ? "Cancel download" : "Download"}
                  </button>
                )}
                <button
                  type="button"
                  className="ghost-btn px-3 py-2 text-sm"
                  onClick={() => onRename(itemPath, item.name)}
                >
                  Rename
                </button>
                <button
                  type="button"
                  className="rounded-full border border-red-200 bg-white px-3 py-2 text-sm text-[var(--danger)] hover:bg-red-50"
                  onClick={() => onDelete(itemPath)}
                >
                  Delete
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
