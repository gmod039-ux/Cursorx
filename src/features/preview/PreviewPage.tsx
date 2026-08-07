import { Eye } from "lucide-react";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export function PreviewPage() {
  return (
    <PagePlaceholder
      title="Preview"
      icon={Eye}
      description="Preview a cursor theme live, including animated .ani cursors, before applying it to your system."
    />
  );
}