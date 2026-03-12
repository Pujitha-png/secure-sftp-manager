"use client";

import React, { useEffect, useRef, useState } from "react";

import { fetchDirectory } from "@/lib/api";
import type { SftpListItem } from "@/types/sftp";

interface DirectoryTreeProps {
  rootPath: string;
  currentPath: string;
  rootItems: SftpListItem[];
  onNavigate: (path: string) => void;
}

type DirectoryCache = Record<string, SftpListItem[]>;

function getDirectoryChildren(cache: DirectoryCache, path: string): SftpListItem[] {
  return (cache[path] ?? []).filter((item) => item.type === "d");
}

interface DirectoryNodeProps {
  path: string;
  label: string;
  depth: number;
  currentPath: string;
  cache: DirectoryCache;
  expandedPaths: Set<string>;
  loadingPaths: Set<string>;
  onToggle: (path: string) => void;
  onNavigate: (path: string) => void;
}

function DirectoryNode({ path, label, depth, currentPath, cache, expandedPaths, loadingPaths, onToggle, onNavigate }: DirectoryNodeProps) {
  const isExpanded = expandedPaths.has(path);
  const isActive = currentPath === path;
  const childDirectories = getDirectoryChildren(cache, path);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 0.75}rem` }}>
        <button
          type="button"
          aria-label={isExpanded ? `Collapse ${label}` : `Expand ${label}`}
          className="ghost-btn flex h-7 w-7 items-center justify-center text-xs font-semibold"
          onClick={() => onToggle(path)}
        >
          {isExpanded ? "-" : "+"}
        </button>
        <button
          type="button"
          className={`flex-1 rounded-2xl border px-3 py-2 text-left transition ${isActive ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--ink)]" : "border-[var(--border)] bg-white/70 hover:border-[var(--accent)]"}`}
          onClick={() => onNavigate(path)}
        >
          {label}
        </button>
      </div>

      {isExpanded && loadingPaths.has(path) && <p className="pl-12 text-sm text-[var(--muted)]">Loading directories...</p>}

      {isExpanded && childDirectories.length > 0 && (
        <div className="space-y-2">
          {childDirectories.map((directory) => {
            const childPath = `${path.replace(/\/$/, "")}/${directory.name}`;
            return (
              <DirectoryNode
                key={childPath}
                path={childPath}
                label={directory.name}
                depth={depth + 1}
                currentPath={currentPath}
                cache={cache}
                expandedPaths={expandedPaths}
                loadingPaths={loadingPaths}
                onToggle={onToggle}
                onNavigate={onNavigate}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DirectoryTree({ rootPath, currentPath, rootItems, onNavigate }: DirectoryTreeProps) {
  const [cache, setCache] = useState<DirectoryCache>({ [rootPath]: rootItems });
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set([rootPath]));
  const [loadingPaths, setLoadingPaths] = useState<Set<string>>(new Set());
  const cacheRef = useRef<DirectoryCache>({ [rootPath]: rootItems });

  const loadDirectory = async (path: string) => {
    if (cacheRef.current[path]) {
      return;
    }

    setLoadingPaths((previous) => new Set(previous).add(path));

    try {
      const items = await fetchDirectory(path);
      cacheRef.current = { ...cacheRef.current, [path]: items };
      setCache(cacheRef.current);
    } finally {
      setLoadingPaths((previous) => {
        const next = new Set(previous);
        next.delete(path);
        return next;
      });
    }
  };

  const togglePath = (path: string) => {
    setExpandedPaths((previous) => {
      const next = new Set(previous);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });

    void loadDirectory(path);
  };

  useEffect(() => {
    cacheRef.current = { ...cacheRef.current, [rootPath]: rootItems };
    setCache(cacheRef.current);
  }, [rootItems, rootPath]);

  useEffect(() => {
    const parts = currentPath.split("/").filter(Boolean);
    const ancestors: string[] = [];

    for (let index = 1; index <= parts.length; index += 1) {
      const candidate = `/${parts.slice(0, index).join("/")}`;
      if (candidate.startsWith(rootPath)) {
        ancestors.push(candidate);
      }
    }

    setExpandedPaths((previous) => {
      const next = new Set(previous);
      ancestors.forEach((ancestor) => next.add(ancestor));
      return next;
    });

    void Promise.all(ancestors.map((ancestor) => loadDirectory(ancestor)));
  }, [currentPath, rootPath]);

  return (
    <aside className="panel scrollbar-thin rounded-3xl p-4" data-test-id="directory-tree">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Directories</h2>
        <button
          type="button"
          className="ghost-btn px-3 py-1 text-sm font-medium"
          onClick={() => onNavigate(rootPath)}
        >
          Root
        </button>
      </div>
      <DirectoryNode
        path={rootPath}
        label={rootPath}
        depth={0}
        currentPath={currentPath}
        cache={cache}
        expandedPaths={expandedPaths}
        loadingPaths={loadingPaths}
        onToggle={togglePath}
        onNavigate={onNavigate}
      />
    </aside>
  );
}
