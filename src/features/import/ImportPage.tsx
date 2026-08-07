import { FolderDown } from "lucide-react";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export function ImportPage() {
  return (
    <PagePlaceholder
      title="Import"
      icon={FolderDown}
      description="Import cursor packs from a folder or a ZIP archive. Files are validated and organized automatically."
    />
  );
}