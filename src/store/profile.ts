import { create } from "zustand";
import {
  getCurrentProfile as getCurrentProfileBridge,
  signInWithGoogle as signInWithGoogleBridge,
  signOut as signOutBridge,
  updateProfileName as updateProfileNameBridge,
  updateProfileAvatar as updateProfileAvatarBridge,
} from "@/lib/bridge";
import type { BridgeResult, GoogleProfile } from "@/lib/types";

interface ProfileState {
  /**
   * The active profile. This is either the signed-in Google account or the
   * local guest (signed-out, beta) profile — both share the same editable
   * identity UI and scoped data. The guest profile is always present, so
   * `profile` is `null` only while the persisted session is being restored.
   */
  profile: GoogleProfile | null;
  /** true while the persisted session is being restored at startup */
  restoring: boolean;
  /** true while the OAuth browser flow is running */
  signingIn: boolean;
  /** restore the current profile (guest or Google) at startup */
  refresh: () => Promise<void>;
  /** start the Google OAuth flow */
  signIn: () => Promise<BridgeResult<GoogleProfile>>;
  /** sign out and return to the clean local guest profile */
  signOut: () => Promise<BridgeResult<GoogleProfile>>;
  /** persist a new nickname for the active profile */
  updateName: (name: string) => Promise<BridgeResult<GoogleProfile>>;
  /** persist a locally chosen image as the active profile's avatar */
  updateAvatar: (path: string) => Promise<BridgeResult<GoogleProfile>>;
}

export const useProfileStore = create<ProfileState>((set) => ({
  profile: null,
  restoring: true,
  signingIn: false,

  refresh: async () => {
    set({ restoring: true });
    const result = await getCurrentProfileBridge();
    if (result.ok) {
      set({ profile: result.data, restoring: false });
    } else {
      set({ profile: null, restoring: false });
    }
  },

  signIn: async () => {
    set({ signingIn: true });
    const result = await signInWithGoogleBridge();
    set({ signingIn: false });
    if (result.ok) set({ profile: result.data });
    return result;
  },

  signOut: async () => {
    const result = await signOutBridge();
    if (result.ok) set({ profile: result.data });
    return result;
  },

  updateName: async (name) => {
    const result = await updateProfileNameBridge(name);
    if (result.ok) set({ profile: result.data });
    return result;
  },

  updateAvatar: async (path) => {
    const result = await updateProfileAvatarBridge(path);
    if (result.ok) set({ profile: result.data });
    return result;
  },
}));

/**
 * The key namespace scoping localStorage-backed user state (game save,
 * originals favorites) to the active profile so switching profiles never
 * leaks one user's data to another.
 */
export function accountScopeKey(): string {
  const id = useProfileStore.getState().profile?.id;
  return id ? id : "guest";
}
