import { FileManager } from "@/components/file-manager";
import { getBaseDirectory } from "@/lib/paths";
import { listDirectory } from "@/lib/sftp";

export default async function Home() {
  const initialPath = getBaseDirectory();
  const initialItems = await listDirectory(initialPath).catch(() => []);

  return <FileManager initialPath={initialPath} initialItems={initialItems} />;
}
