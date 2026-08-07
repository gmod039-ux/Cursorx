import { create } from "zustand";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  MousePointer2,
  Eye,
  FolderDown,
  Bookmark,
  Settings,
  Info,
  Sparkles,
} from "lucide-react";

export type ViewId =
  | "dashboard"
  | "originals"
  | "packs"
  | "preview"
  | "import"
  | "presets"
  | "settings"
  | "about";

export interface NavItem {
  id: ViewId;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "originals", label: "CursorX Originals", icon: Sparkles },
  { id: "packs", label: "Installed Packs", icon: MousePointer2 },
  { id: "preview", label: "Preview", icon: Eye },
  { id: "import", label: "Import", icon: FolderDown },
  { id: "presets", label: "Presets", icon: Bookmark },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "about", label: "About", icon: Info },
];

interface NavigationState {
  view: ViewId;
  /** optional pack id to focus when the preview view is opened */
  previewPackId?: string;
  setView: (view: ViewId) => void;
  /** navigate to the preview view for a specific pack */
  openPreview: (packId: string) => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  view: "dashboard",
  setView: (view) => set({ view }),
  openPreview: (packId) => set({ view: "preview", previewPackId: packId }),
}));
