import { create } from "zustand";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Sparkles,
  MousePointer2,
  Eye,
  FolderDown,
  Bookmark,
  Settings,
  Info,
  Gamepad2,
  MousePointerClick,
  PackageOpen,
  Store,
  Library,
  UserCircle,
} from "lucide-react";

export type ViewId =
  | "dashboard"
  | "profile"
  | "originals"
  | "packs"
  | "preview"
  | "import"
  | "presets"
  | "settings"
  | "about"
  | "arcade"
  | "clicker"
  | "casestore"
  | "shop"
  | "collection";

export type NavSection = "core" | "game" | "tools";

export interface NavItem {
  id: ViewId;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
  section?: NavSection;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, section: "core" },
  { id: "profile", label: "Profile", icon: UserCircle, section: "core" },
  { id: "arcade", label: "Arcade", icon: Gamepad2, section: "game" },
  { id: "clicker", label: "Coin Clicker", icon: MousePointerClick, section: "game" },
  { id: "casestore", label: "Case Store", icon: PackageOpen, section: "game" },
  { id: "shop", label: "Shop", icon: Store, section: "game" },
  { id: "collection", label: "Collection", icon: Library, section: "game" },
  { id: "originals", label: "CursorX Originals", icon: Sparkles, section: "tools" },
  { id: "packs", label: "Installed Packs", icon: MousePointer2, section: "tools" },
  { id: "preview", label: "Preview", icon: Eye, section: "tools" },
  { id: "import", label: "Import", icon: FolderDown, section: "tools" },
  { id: "presets", label: "Presets", icon: Bookmark, section: "tools" },
  { id: "settings", label: "Settings", icon: Settings, section: "tools" },
  { id: "about", label: "About", icon: Info, section: "tools" },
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
