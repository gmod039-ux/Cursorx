import { Settings } from "lucide-react";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export function SettingsPage() {
  return (
    <PagePlaceholder
      title="Settings"
      icon={Settings}
      description="Configure auto-start, backup behavior, tray preferences, and platform-specific cursor options."
    />
  );
}