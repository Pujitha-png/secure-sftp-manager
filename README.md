# Secure SFTP Manager

A browser-based SFTP file manager built with **Next.js 15**, **TypeScript**, and **Docker Compose**. SFTP credentials never leave the server — all operations are proxied through Next.js API routes.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [API Reference](#api-reference)
- [Running Tests](#running-tests)

---

## Features

- **Server-side credentials** — SFTP host, port, username, and password are never exposed to the browser
- **Directory tree** — collapsible, lazy-loading sidebar for navigating the remote filesystem
- **Breadcrumb navigation** — clickable path segments for quick directory jumps
- **File listing** — tabular view of directory contents with size and last-modified metadata
- **Upload** — multipart upload with streaming, 100 MB body limit
- **Download** — streamed file download with in-browser cancel support
- **Rename** — inline rename of files and directories
- **Delete** — permanent removal of files and directories
- **Create folder** — new directory creation at any path within `/upload`
- **Preview panel** — renders images inline; displays text files with syntax-aware formatting; shows a placeholder for unsupported types
- **Path sanitization** — all paths are validated and scoped to `/upload` to prevent directory traversal

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15.1.6 (App Router, standalone output) |
| Language | TypeScript 5.7 |
| Styling | Tailwind CSS 3.4 |
| SFTP client | ssh2-sftp-client 12.0.1 |
| Validation | Zod 3 |
| Testing | Vitest 2 + Testing Library |
| Container | Docker (node:22-alpine + atmoz/sftp) |

---

## Project Structure

```
secure-sftp-manager/
├── app/
│   ├── api/
│   │   ├── health/          # GET  /api/health
│   │   └── sftp/
│   │       ├── delete/      # DELETE /api/sftp/delete
│   │       ├── download/    # GET    /api/sftp/download
│   │       ├── list/        # GET    /api/sftp/list
│   │       ├── mkdir/       # POST   /api/sftp/mkdir
│   │       ├── preview/     # GET    /api/sftp/preview
│   │       ├── rename/      # PATCH  /api/sftp/rename
│   │       └── upload/      # POST   /api/sftp/upload
│   ├── globals.css
│   ├── icon.svg
│   └── page.tsx
├── components/
│   ├── breadcrumbs.tsx
│   ├── directory-contents.tsx
│   ├── directory-tree.tsx
│   ├── file-manager.tsx
│   └── preview-panel.tsx
├── docker/
│   └── sftp/
│       └── upload/          # Seed files served by the test SFTP container
├── lib/
│   ├── api.ts               # Client-side fetch helpers
│   ├── env.ts               # Environment variable validation
│   ├── errors.ts            # ApiError class
│   ├── paths.ts             # sanitizeSftpPath()
│   └── sftp.ts              # Singleton SFTP client + all operations
├── tests/
│   └── ui.test.tsx          # Vitest + Testing Library UI tests
├── types/
│   └── ssh2-sftp-client.d.ts
├── docker-compose.yml
├── Dockerfile
└── .env.example
```

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### Running the Application

```bash
# 1. Clone the repository
git clone <repo-url>
cd secure-sftp-manager

# 2. Copy the example environment file
cp .env.example .env

# 3. Build and start all services
docker compose up --build
```

The app will be available at **http://localhost:3000**.

`docker compose up --build` is the only command needed to run the application. It builds the Next.js app image and starts two containers:

| Container | Image | Port | Role |
|---|---|---|---|
| `app` | Built from `Dockerfile` (node:22-alpine) | `3000` | Next.js production server |
| `sftp` | `atmoz/sftp` | `2222` | Test SFTP server |

The `app` container waits for the `sftp` container to pass its healthcheck before starting. Once both are healthy, the Next.js app connects to the SFTP server over the internal Docker network using the hostname `sftp`. The SFTP server is pre-seeded with sample files from `docker/sftp/upload/`.

**Subsequent runs** — if no code has changed, omit `--build` to skip the image rebuild:

```bash
docker compose up
```

**Detached mode** — run containers in the background:

```bash
docker compose up --build -d
```

**Stopping** — press `Ctrl+C`, or if running detached:

```bash
docker compose down
```

---

## Environment Variables

Copy `.env.example` to `.env` and adjust values as needed.

| Variable | Default | Description |
|---|---|---|
| `SFTP_HOST` | `sftp` | Hostname of the SFTP server (`sftp` resolves inside Docker) |
| `SFTP_PORT` | `22` | SSH port |
| `SFTP_USER` | `testuser` | SFTP username |
| `SFTP_PASSWORD` | `testpass` | SFTP password |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:3000` | Public base URL used by client-side fetch calls |

> **Note:** `SFTP_HOST`, `SFTP_PORT`, `SFTP_USER`, and `SFTP_PASSWORD` are server-only variables and are never sent to the browser.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production build |
| `npm run start` | Start production server (not used with standalone output) |
| `npm run typecheck` | Run TypeScript type checker with no emit |
| `npm run test` | Run Vitest test suite |
| `npm run lint` | Run ESLint |

---

## API Reference

All routes are prefixed with `/api`.

### `GET /api/health`
Returns `200 OK` when the server is running.

### `GET /api/sftp/list?path=<path>`
Lists files and directories at the given path.

### `GET /api/sftp/download?path=<path>`
Streams the file at `path` as an attachment download.

### `GET /api/sftp/preview?path=<path>`
Returns the file content for preview. Images are returned as base64; text files as UTF-8 strings.

### `POST /api/sftp/upload`
Accepts a `multipart/form-data` body with a `file` field and a `path` field indicating the target directory.

### `PATCH /api/sftp/rename`
```json
{ "oldPath": "/upload/old-name.txt", "newPath": "/upload/new-name.txt" }
```

### `DELETE /api/sftp/delete`
```json
{ "path": "/upload/file.txt" }
```

### `POST /api/sftp/mkdir`
```json
{ "path": "/upload/new-folder" }
```
Returns `201 Created` on success.

---

## Running Tests

```bash
# Type-check the entire project
npm run typecheck

# Run the full test suite
npm run test
```

The test suite covers path sanitization security rules and all major UI interactions (directory listing, upload, download, rename, delete, create folder, preview).
