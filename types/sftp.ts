export type SftpItemType = "d" | "-" | "l";

export interface SftpRights {
  user: string;
  group: string;
  other: string;
}

export interface SftpListItem {
  name: string;
  type: SftpItemType;
  size: number;
  modifyTime: number;
  rights: SftpRights;
}

export interface PreviewResponse {
  kind: "text" | "image" | "json" | "markdown" | "unsupported";
  path: string;
  name: string;
  mimeType: string;
  size: number;
  modifyTime: number;
  content?: string;
  dataUrl?: string;
}
