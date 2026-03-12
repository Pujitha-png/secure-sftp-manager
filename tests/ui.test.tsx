// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  fetchDirectory: vi.fn(),
  fetchPreview: vi.fn(),
  removePath: vi.fn(),
  renameResource: vi.fn(),
  createDirectory: vi.fn(),
  uploadFile: vi.fn(),
  downloadFile: vi.fn()
}));

vi.mock("@/lib/api", () => ({
  fetchDirectory: apiMocks.fetchDirectory,
  fetchPreview: apiMocks.fetchPreview,
  removePath: apiMocks.removePath,
  renameResource: apiMocks.renameResource,
  createDirectory: apiMocks.createDirectory,
  uploadFile: apiMocks.uploadFile,
  downloadFile: apiMocks.downloadFile
}));

vi.mock("@/components/directory-contents", () => ({
  DirectoryContents: ({ currentPath, onNavigate, onPreview, onDownload, onCancelDownload, onRename, onDelete, activeDownloadPath }: {
    currentPath: string;
    onNavigate: (path: string) => void;
    onPreview: (path: string) => void;
    onDownload: (path: string) => void;
    onCancelDownload: () => void;
    onRename: (path: string, currentName: string) => void;
    onDelete: (path: string) => void;
    activeDownloadPath: string | null;
  }) => {
    const dirs = ["docs", "images"];
    const files = ["alpha.txt", "beta.png", "gamma.zip"];

    return (
      <div className="grid gap-3">
        {dirs.map((name) => {
          const path = `${currentPath}/${name}`.replace(/\/\//g, "/");
          return (
            <article key={path} data-test-id="dir-item">
              <button type="button" onClick={() => onNavigate(path)}>
                {name}
              </button>
              <button type="button" onClick={() => onRename(path, name)}>
                Rename
              </button>
              <button type="button" onClick={() => onDelete(path)}>
                Delete
              </button>
            </article>
          );
        })}
        {files.map((name) => {
          const path = `${currentPath}/${name}`.replace(/\/\//g, "/");
          return (
            <article key={path} data-test-id="file-item">
              <button type="button" onClick={() => onPreview(path)}>
                {name}
              </button>
              <button type="button" onClick={() => onPreview(path)}>
                Preview
              </button>
              <button type="button" onClick={() => (activeDownloadPath === path ? onCancelDownload() : onDownload(path))}>
                {activeDownloadPath === path ? "Cancel download" : "Download"}
              </button>
              <button type="button" onClick={() => onRename(path, name)}>
                Rename
              </button>
              <button type="button" onClick={() => onDelete(path)}>
                Delete
              </button>
            </article>
          );
        })}
      </div>
    );
  }
}));

import { FileManager } from "@/components/file-manager";
import type { PreviewResponse, SftpListItem } from "@/types/sftp";

const initialItems: SftpListItem[] = [
  {
    name: "docs",
    type: "d",
    size: 0,
    modifyTime: 1,
    rights: { user: "rwx", group: "r-x", other: "r-x" }
  },
  {
    name: "images",
    type: "d",
    size: 0,
    modifyTime: 1,
    rights: { user: "rwx", group: "r-x", other: "r-x" }
  },
  {
    name: "alpha.txt",
    type: "-",
    size: 10,
    modifyTime: 1,
    rights: { user: "rw-", group: "r--", other: "r--" }
  },
  {
    name: "beta.png",
    type: "-",
    size: 20,
    modifyTime: 1,
    rights: { user: "rw-", group: "r--", other: "r--" }
  },
  {
    name: "gamma.zip",
    type: "-",
    size: 30,
    modifyTime: 1,
    rights: { user: "rw-", group: "r--", other: "r--" }
  }
];

beforeEach(() => {
  vi.clearAllMocks();
  apiMocks.fetchDirectory.mockResolvedValue(initialItems);
  apiMocks.createDirectory.mockResolvedValue(undefined);
  apiMocks.uploadFile.mockResolvedValue({ filePath: "/upload/new.txt" });
  apiMocks.downloadFile.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

describe("FileManager UI", () => {
  it("renders the required layout hooks and file counts", async () => {
    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    expect(screen.getByTestId("directory-tree")).toBeInTheDocument();
    expect(screen.getByTestId("file-list-view")).toBeInTheDocument();
    expect(screen.getByTestId("breadcrumbs")).toBeInTheDocument();

    expect(await screen.findAllByTestId("dir-item")).toHaveLength(2);
    expect(screen.getAllByTestId("file-item")).toHaveLength(3);
  });

  it("shows the plain text preview panel for a text file", async () => {
    const preview: PreviewResponse = {
      kind: "text",
      path: "/upload/alpha.txt",
      name: "alpha.txt",
      mimeType: "text/plain",
      size: 10,
      modifyTime: Date.now(),
      content: "hello world"
    };
    apiMocks.fetchPreview.mockResolvedValue(preview);

    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    await screen.findAllByTestId("file-item");
    await userEvent.click(screen.getAllByRole("button", { name: "Preview" })[0]);

    expect(await screen.findByTestId("preview-panel")).toBeInTheDocument();
    expect(screen.getByTestId("preview-text")).toHaveTextContent("hello world");
  });

  it("renders buffer-like preview payloads without crashing the UI", async () => {
    const preview = {
      kind: "text",
      path: "/upload/alpha.txt",
      name: "alpha.txt",
      mimeType: "text/plain",
      size: 10,
      modifyTime: Date.now(),
      content: {
        type: "Buffer",
        data: [104, 101, 108, 108, 111]
      }
    } as unknown as PreviewResponse;

    apiMocks.fetchPreview.mockResolvedValue(preview);

    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    await screen.findAllByTestId("file-item");
    await userEvent.click(screen.getAllByRole("button", { name: "Preview" })[0]);

    expect(await screen.findByTestId("preview-panel")).toBeInTheDocument();
    expect(screen.getByTestId("preview-text")).toHaveTextContent('"type": "Buffer"');
  });

  it("shows upload progress while a file upload is in flight", async () => {
    apiMocks.uploadFile.mockImplementation(async (_path: string, _file: File, onProgress: (progress: number) => void) => {
      onProgress(25);
      await new Promise((resolve) => setTimeout(resolve, 0));
      onProgress(75);
      await new Promise(() => undefined);
    });

    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["test"], "upload.txt", { type: "text/plain" });

    await userEvent.upload(input, file);

    expect(await screen.findByTestId("upload-progress-bar")).toBeInTheDocument();
  });

  it("loads nested directories when a tree node is expanded", async () => {
    apiMocks.fetchDirectory.mockImplementation(async (path: string) => {
      if (path === "/upload/docs") {
        return [
          {
            name: "archive",
            type: "d",
            size: 0,
            modifyTime: 1,
            rights: { user: "rwx", group: "r-x", other: "r-x" }
          }
        ];
      }

      return initialItems;
    });

    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    await userEvent.click(screen.getAllByRole("button", { name: "Expand docs" })[0]);

    expect(await screen.findByRole("button", { name: "archive" })).toBeInTheDocument();
  });

  it("creates a new folder from the toolbar action", async () => {
    const promptSpy = vi.spyOn(window, "prompt").mockReturnValue("new-folder");

    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    await userEvent.click(screen.getByRole("button", { name: "New folder" }));

    await waitFor(() => {
      expect(apiMocks.createDirectory).toHaveBeenCalledWith("/upload/new-folder");
    });

    promptSpy.mockRestore();
  });

  it("switches a file action to cancel while a streamed download is active", async () => {
    apiMocks.downloadFile.mockImplementation((_path: string, signal: AbortSignal) => {
      return new Promise<void>((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });

    render(<FileManager initialPath="/upload" initialItems={initialItems} />);

    await screen.findAllByTestId("file-item");
    await userEvent.click(screen.getAllByRole("button", { name: "Download" })[0]);
    expect(await screen.findByRole("button", { name: "Cancel download" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel download" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Cancel download" })).not.toBeInTheDocument();
    });
  });
});
