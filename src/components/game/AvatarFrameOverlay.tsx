import { cn } from "@/lib/utils";
import type { ProfileFrame } from "@/game/types";

/**
 * Overlays a collectible profile-frame PNG around an avatar. The frame asset
 * ships with a transparent center (measured into the manifest at build time),
 * so it can be stacked directly on top of the avatar image — scaled so that
 * transparent center aligns with the avatar square instead of covering it.
 *
 * The frame stays width-dominant (frames are wide ellipses), its PNG aspect
 * ratio is preserved, and it is always centred on the avatar. Because the
 * scale is derived from each PNG's own hole geometry, every frame hugs the
 * avatar the same way whether the avatar is a 32px sidebar chip or a 64px
 * profile portrait. A hard cap keeps the frame close-fitting so it never
 * dominates the avatar.
 */
function fitScale(frame: ProfileFrame): number {
  const hx = frame.holeX && frame.holeX > 0 ? frame.holeX : 0.55;
  const hy = frame.holeY && frame.holeY > 0 ? frame.holeY : 0.58;
  const w = frame.w && frame.w > 0 ? frame.w : 1;
  const h = frame.h && frame.h > 0 ? frame.h : 1;
  // For a square avatar the frame must be big enough that BOTH hole
  // dimensions clear the avatar sides. Scale is then held below a true
  // hole-fit cap so the ring reads as a snug, premium halo around the avatar
  // instead of a frame that dominates it — the avatar's face stays clearly
  // visible through the transparent centre, and the ring won't bleed over
  // adjacent text in the sidebar or profile header.
  const fullFit = Math.max(1 / hx, w / h / hy);
  return Math.min(fullFit * 1.02, 1.9);
}

export function AvatarFrameOverlay({
  frame,
  className,
}: {
  frame?: ProfileFrame;
  className?: string;
}) {
  if (!frame) return null;
  const scale = fitScale(frame);
  return (
    <img
      src={frame.image}
      alt=""
      aria-hidden
      draggable={false}
      className={cn(
        "pointer-events-none absolute left-1/2 top-1/2 h-auto max-w-none select-none -translate-x-1/2 -translate-y-1/2",
        className,
      )}
      style={{ width: `${scale * 100}%` }}
    />
  );
}