import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { open } from "@tauri-apps/plugin-dialog";
import { convertFileSrc } from "@tauri-apps/api/core";
import {
  User,
  LogOut,
  ShieldCheck,
  Loader2,
  Mail,
  AtSign,
  Clock,
  Pencil,
  Camera,
  Check,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { useProfileStore } from "@/store/profile";
import { useToastStore } from "@/store/toast";
import type { BridgeError, GoogleProfile } from "@/lib/types";

const isTauriRuntime =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Google's multicolor "G" mark, drawn inline to avoid an external asset. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/**
 * Resolves the avatar to something the webview can render: a custom avatar is
 * a local file (served via the asset protocol), otherwise the Google picture.
 */
function avatarSrc(profile: GoogleProfile): string | undefined {
  if (profile.avatar) {
    if (isTauriRuntime) return convertFileSrc(profile.avatar);
    return profile.avatar;
  }
  return profile.picture;
}

function Avatar({ profile }: { profile: GoogleProfile }) {
  const src = avatarSrc(profile);
  return (
    <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-accent-500/15 ring-1 ring-inset ring-accent-500/25">
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-lg font-semibold text-accent-300">{initials(profile.name)}</span>
      )}
      <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
    </div>
  );
}

export function ProfilePage() {
  const profile = useProfileStore((s) => s.profile);
  const restoring = useProfileStore((s) => s.restoring);
  const signingIn = useProfileStore((s) => s.signingIn);
  const signIn = useProfileStore((s) => s.signIn);
  const signOut = useProfileStore((s) => s.signOut);
  const updateName = useProfileStore((s) => s.updateName);
  const updateAvatar = useProfileStore((s) => s.updateAvatar);
  const toast = useToastStore((s) => s.toast);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BridgeError | null>(null);

  // Nickname editing
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile?.name ?? "");
  const [nameBusy, setNameBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    setNameDraft(profile?.name ?? "");
  }, [profile?.name]);

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    const res = await signIn();
    setBusy(false);
    if (res.ok) toast("success", `Welcome, ${res.data.name}`, "Signed in with your Google account.");
    else {
      setError(res.error);
      if (res.error.code === "permission_denied") {
        toast("info", "Sign-in cancelled", "You can try again whenever you like.");
      } else {
        toast("error", "Sign-in failed", res.error.message);
      }
    }
  }

  async function handleSignOut() {
    setError(null);
    setBusy(true);
    const res = await signOut();
    setBusy(false);
    if (res.ok) toast("info", "Signed out", "Your Google account is no longer connected.");
    else toast("error", "Sign-out failed", res.error.message);
  }

  async function handleSaveName() {
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      toast("error", "Nickname required", "Nickname cannot be empty.");
      return;
    }
    setError(null);
    setNameBusy(true);
    const res = await updateName(trimmed);
    setNameBusy(false);
    if (res.ok) {
      setEditingName(false);
      toast("success", "Nickname updated", "Your nickname is saved to your account.");
    } else {
      setError(res.error);
      toast("error", "Could not update nickname", res.error.message);
    }
  }

  async function handlePickAvatar() {
    if (!isTauriRuntime) {
      toast("error", "Unavailable", "Avatar upload is a desktop-app feature.");
      return;
    }
    setError(null);
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp"] }],
      });
      if (!selected || typeof selected !== "string") return;
      setAvatarBusy(true);
      const res = await updateAvatar(selected);
      setAvatarBusy(false);
      if (res.ok) toast("success", "Avatar updated", "Your new avatar is saved to your account.");
      else {
        setError(res.error);
        toast("error", "Could not update avatar", res.error.message);
      }
    } catch (err) {
      setAvatarBusy(false);
      toast("error", "Could not update avatar", String(err));
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <PageHeader
        icon={User}
        title="Profile"
        description="Sign in with your Google account to get your own account-scoped profile, settings, and saved state across restarts. Your cursor packs, presets, and backups stay local and are never sent anywhere."
        badge={profile ? <Badge variant="success">Signed in</Badge> : undefined}
      />

      {restoring ? (
        <EmptyState
          icon={User}
          title="Restoring your session…"
          description="Checking whether you are still signed in."
        />
      ) : !profile ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Card>
            <CardContent className="flex flex-col gap-5 p-8">
              <div className="flex items-center gap-4">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-accent-500/10 ring-1 ring-inset ring-accent-500/20">
                  <GoogleMark />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-semibold tracking-tight text-fg-100">
                    Sign in with Google
                  </span>
                  <span className="text-[12px] text-fg-400">
                    Real OAuth 2.0 with PKCE — no passwords stored by CursorX.
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {[
                  "Your profile picture, name, and email from Google",
                  "Your session survives app restarts (tokens refresh automatically)",
                  "Each Google account gets its own settings and saved state — switching accounts never mixes data",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                    <span className="text-[13px] leading-relaxed text-fg-300">{item}</span>
                  </div>
                ))}
              </div>

              <Button
                size="lg"
                className="mt-1 w-full gap-2.5"
                onClick={() => void handleSignIn()}
                disabled={busy || signingIn}
              >
                {busy || signingIn ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <GoogleMark />
                )}
                {busy || signingIn ? "Waiting for Google…" : "Continue with Google"}
              </Button>

              {error && (
                <div className="flex flex-col gap-1 rounded-lg border border-danger/25 bg-danger/10 p-3">
                  <span className="text-[12px] font-medium text-danger">{error.message}</span>
                  {error.hint && <span className="text-[11px] leading-relaxed text-danger/80">{error.hint}</span>}
                  {error.detail && (
                    <span className="text-[11px] leading-relaxed text-danger/60">{error.detail}</span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-4 p-8">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-fg-400">
                How it works
              </h2>
              <ol className="flex flex-col gap-3">
                {[
                  "A browser window opens Google's official consent screen.",
                  "You choose an account and approve the requested scopes.",
                  "CursorX receives a one-time code on a local callback and exchanges it for a short-lived token using PKCE.",
                  "Your profile and account-scoped data are stored privately in the app data folder and restored on the next launch.",
                ].map((step, i) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-hover text-[11px] font-semibold text-fg-300">
                      {i + 1}
                    </span>
                    <span className="text-[13px] leading-relaxed text-fg-300">{step}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Card className="border-accent-500/30">
            <CardContent className="flex flex-col gap-5 p-8">
              <div className="flex items-start gap-5">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => void handlePickAvatar()}
                    disabled={avatarBusy}
                    title="Change avatar"
                    className="group relative block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-accent-500/50"
                  >
                    {avatarBusy ? (
                      <div className="flex size-16 items-center justify-center rounded-2xl bg-accent-500/15 ring-1 ring-inset ring-accent-500/25">
                        <Loader2 className="size-5 animate-spin text-accent-300" />
                      </div>
                    ) : (
                      <Avatar profile={profile} />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-bg-950/55 text-accent-200 opacity-0 transition-opacity group-hover:opacity-100">
                      <Camera className="size-5" />
                    </span>
                  </button>
                </div>

                <div className="flex min-w-0 flex-col gap-1 pt-0.5">
                  {editingName ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleSaveName();
                          if (e.key === "Escape") {
                            setNameDraft(profile.name);
                            setEditingName(false);
                          }
                        }}
                        autoFocus
                        maxLength={40}
                        className="h-8 max-w-[220px]"
                        placeholder="Nickname"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="size-8 gap-1.5 px-2"
                        onClick={() => void handleSaveName()}
                        disabled={nameBusy}
                        title="Save nickname"
                      >
                        {nameBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="size-8 gap-1.5 px-2"
                        onClick={() => {
                          setNameDraft(profile.name);
                          setEditingName(false);
                        }}
                        disabled={nameBusy}
                        title="Cancel"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ) : (
                    <span className="group/name flex items-center gap-2">
                      <span className="truncate text-xl font-semibold tracking-tight text-fg-100">
                        {profile.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingName(true)}
                        title="Edit nickname"
                        className="flex size-6 items-center justify-center rounded-md text-fg-500 opacity-0 transition-opacity hover:bg-surface-hover hover:text-fg-200 group-hover/name:opacity-100"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-[13px] text-fg-400">
                    <Mail className="size-3.5" />
                    <span className="truncate">{profile.email}</span>
                  </span>
                  {editingName && (
                    <span className="text-[11px] text-fg-500">
                      Enter to save · Esc to cancel
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface/40 px-4 py-3">
                  <AtSign className="size-4 text-fg-500" />
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider text-fg-500">Account id</span>
                    <span className="font-mono text-[12px] text-fg-200">{profile.id.slice(0, 16)}…</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface/40 px-4 py-3">
                  <Clock className="size-4 text-fg-500" />
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider text-fg-500">Last sign-in</span>
                    <span className="text-[12px] text-fg-200">
                      {new Date(profile.lastSignedInAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {[
                  "Your session is restored automatically when you reopen CursorX",
                  "Your nickname and avatar are stored privately and follow this account",
                  "Signed out here returns you to a clean guest state on this device",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                    <span className="text-[13px] leading-relaxed text-fg-300">{item}</span>
                  </div>
                ))}
              </div>

              {error && (
                <div className="flex flex-col gap-1 rounded-lg border border-danger/25 bg-danger/10 p-3">
                  <span className="text-[12px] font-medium text-danger">{error.message}</span>
                  {error.hint && <span className="text-[11px] leading-relaxed text-danger/80">{error.hint}</span>}
                  {error.detail && (
                    <span className="text-[11px] leading-relaxed text-danger/60">{error.detail}</span>
                  )}
                </div>
              )}

              <Button
                variant="destructive"
                className="mt-1 w-full gap-2"
                onClick={() => void handleSignOut()}
                disabled={busy || editingName}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
                Sign out
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-4 p-8">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-fg-400">
                Your data is account-scoped
              </h2>
              <p className="text-[13px] leading-relaxed text-fg-300">
                Signing in does not upload your cursor packs, presets, backups, themes, or
                preferences anywhere. Each Google account keeps its own copy locally, so
                signing into a different account loads only that account's data — never the
                previous one's.
              </p>
              <div className="flex flex-col gap-3 pt-1">
                {["Local cursor library", "Saved presets & backups", "Themes & preferences", "Arcade progress"].map(
                  (label) => (
                    <div
                      key={label}
                      className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface/40 px-4 py-3"
                    >
                      <span className="text-[13px] text-fg-300">{label}</span>
                      <Badge variant="success">Per account</Badge>
                    </div>
                  ),
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </motion.div>
  );
}
