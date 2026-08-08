import { create } from "zustand";
import {
  getSession as getSessionBridge,
  signInWithGoogle as signInWithGoogleBridge,
  signOut as signOutBridge,
  updateProfileName as updateProfileNameBridge,
  updateProfileAvatar as updateProfileAvatarBridge,
} from "@/lib/bridge";
import type { BridgeResult, GoogleProfile } from "@/lib/types";

interface ProfileState {
  /** the signed-in Google account, or null when signed out (guest) */
  profile: GoogleProfile | null;
  /** true while the persisted session is being restored at startup */
  restoring: boolean;
  /** true while the OAuth browser flow is running */
  signingIn: boolean;
  /** restore the persisted session (token refresh happens in the backend) */
  refresh: () => Promise<void>;
  /** start the Google OAuth flow */
  signIn: () => Promise<BridgeResult<GoogleProfile>>;
  /** sign out and clear the persisted session, returning to guest state */
  signOut: () => Promise<BridgeResult<null>>;
  /** persist a new nickname for the active account */
  updateName: (name: string) => Promise<BridgeResult<GoogleProfile>>;
  /** persist a locally chosen image as the active account's avatar */
  updateAvatar: (path: string) => Promise<BridgeResult<GoogleProfile>>;
}

export const useProfileStore = create<ProfileState>((set) => ({
  profile: null,
  restoring: true,
  signingIn: false,

  refresh: async () => {
    set({ restoring: true });
    const result = await getSessionBridge();
    if (result.ok) {
      set({ profile: result.data ?? null, restoring: false });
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
    if (result.ok) set({ profile: null });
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
 * originals favorites) to the active account so switching accounts never
 * leaks one user's data to another.
 */
export function accountScopeKey(): string {
  const id = useProfileStore.getState().profile?.id;
  return id ? id : "guest";
}
