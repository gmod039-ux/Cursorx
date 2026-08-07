import { Bookmark } from "lucide-react";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export function PresetsPage() {
  return (
    <PagePlaceholder
      title="Presets"
      icon={Bookmark}
      description="Save unlimited cursor presets, export them, and share or re-import them whenever you need."
    />
  );
}