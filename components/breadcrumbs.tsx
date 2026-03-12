import React from "react";

interface BreadcrumbsProps {
  path: string;
  onNavigate: (path: string) => void;
}

export function Breadcrumbs({ path, onNavigate }: BreadcrumbsProps) {
  const parts = path.split("/").filter(Boolean);
  const crumbs = ["/", ...parts.map((_, index) => `/${parts.slice(0, index + 1).join("/")}`)];

  return (
    <nav className="panel flex flex-wrap items-center gap-2 rounded-2xl px-3 py-3 text-sm text-[var(--muted)]" data-test-id="breadcrumbs">
      {crumbs.map((crumbPath, index) => {
        const label = index === 0 ? "upload" : crumbPath.split("/").filter(Boolean).pop() ?? "upload";
        return (
          <button
            key={crumbPath}
            type="button"
            className="ghost-btn px-3 py-1"
            onClick={() => onNavigate(crumbPath === "/" ? "/upload" : crumbPath)}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );
}
