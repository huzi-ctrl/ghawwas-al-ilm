"use client";

import { rankFor } from "@/lib/progression";
import { useGame } from "../GameProvider";
import { Sprite } from "../pixel/PixelArt";
import { DHOW_SPRITE } from "../pixel/sprites";

/** The player's dhow, dressed for their career rank. */
export function useDhow() {
  const { rankProgress } = useGame();
  const rank = rankFor(rankProgress.points);
  return { sprite: DHOW_SPRITE[rank.id], rank: rank.id };
}

/**
 * Dusk on the Gulf, aboard the dhow: crescent moon, a pearling town on the shore and the
 * player's dhow at anchor. Used above the home screen and the diving report.
 */
export function SkyScene({ children, className = "", diverAboard = false }: { children: React.ReactNode; className?: string; diverAboard?: boolean }) {
  const dhow = useDhow();
  return (
    <section className={`sky ${className}`}>
      <div className="sky-art" aria-hidden>
        <Sprite name="moon" scale={4} className="sky-moon" />
        <Sprite name="star" scale={2} className="sky-star sky-star-a" />
        <Sprite name="star" scale={1} className="sky-star sky-star-b" />
        <Sprite name="star" scale={1} className="sky-star sky-star-c" />
        <Sprite name="cloud" scale={4} className="sky-cloud sky-cloud-a" />
        <Sprite name="cloudSmall" scale={3} className="sky-cloud sky-cloud-b" />
        <Sprite name="town" scale={3} className="sky-town" />
        <div className="sky-water" />
        <div className="sky-dhow" data-rank={dhow.rank}>
          <Sprite name={dhow.sprite} scale={3} className="sky-dhow-art" />
          <span className="sky-dhow-glow" />
          {diverAboard && <Sprite name="diver" scale={2} className="sky-diver" />}
        </div>
      </div>
      <div className="sky-content">{children}</div>
    </section>
  );
}

/** Faint monitor lines over everything, when turned on in settings. */
export function CrtOverlay() {
  const { settings } = useGame();
  if (!settings.scanlines) return null;
  return <div className="crt" aria-hidden />;
}
