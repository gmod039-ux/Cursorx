import { MousePointer2 } from "lucide-react";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export function PacksPage() {
  return (
    <PagePlaceholder
      title="Installed Packs"
      icon={MousePointer2}
      description="Curated cursor themes available on this device. Preview and apply any pack with a single click."
    />
  );
}