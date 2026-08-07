import { Info } from "lucide-react";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export function AboutPage() {
  return (
    <PagePlaceholder
      title="About"
      icon={Info}
      description="Version information, credits, licenses, and the technologies powering CursorX."
    />
  );
}