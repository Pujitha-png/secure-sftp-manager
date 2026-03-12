import React from "react";

import type { PreviewResponse } from "@/types/sftp";

interface PreviewPanelProps {
  preview: PreviewResponse | null;
  onClose: () => void;
}

function getPreviewTextContent(preview: PreviewResponse): string {
  if (typeof preview.content === "string") {
    return preview.content;
  }

  if (preview.content == null) {
    return "";
  }

  return JSON.stringify(preview.content, null, 2);
}

export function PreviewPanel({ preview, onClose }: PreviewPanelProps) {
  if (!preview) {
    return (
      <aside className="panel rounded-3xl p-5">
        <h2 className="text-lg font-semibold">Preview</h2>
        <p className="mt-3 text-sm text-[var(--muted)]">Select a file to preview supported content or inspect metadata.</p>
      </aside>
    );
  }

  return (
    <aside className="panel rounded-3xl p-5 animate-fade-up" data-test-id="preview-panel">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{preview.name}</h2>
          <p className="text-sm text-[var(--muted)]">{preview.mimeType} • {Math.round(preview.size / 1024)} KB</p>
        </div>
        <button type="button" className="ghost-btn px-3 py-1 text-sm" onClick={onClose}>
          Close
        </button>
      </div>

      {(preview.kind === "text" || preview.kind === "json" || preview.kind === "markdown") && (
        <pre className="max-h-[420px] overflow-auto rounded-2xl bg-stone-950 p-4 text-sm text-stone-100" data-test-id="preview-text">
          {getPreviewTextContent(preview)}
        </pre>
      )}

      {preview.kind === "image" && preview.dataUrl && (
        <img
          src={preview.dataUrl}
          alt={preview.name}
          className="max-h-[420px] w-full rounded-2xl object-contain bg-white"
          data-test-id="preview-image"
        />
      )}

      {preview.kind === "unsupported" && (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-white/60 p-4 text-sm" data-test-id="preview-unsupported">
          <p>Name: {preview.name}</p>
          <p>Size: {preview.size} bytes</p>
          <p>Modified: {new Date(preview.modifyTime).toLocaleString()}</p>
          <a
            className="pill-btn mt-4 inline-flex px-4 py-2"
            href={`/api/sftp/download?path=${encodeURIComponent(preview.path)}`}
          >
            Download
          </a>
        </div>
      )}
    </aside>
  );
}
