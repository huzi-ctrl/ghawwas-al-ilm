"use client";

import { useT } from "@/i18n";
import { sounds } from "@/lib/sound";
import { useGame } from "../GameProvider";
import { Sprite } from "../pixel/PixelArt";
import { useSheets } from "./Sheets";

/** Menu on the left, sound and settings on the right, an optional label between. */
export function TopBar({ children }: { children?: React.ReactNode }) {
  const openSheet = useSheets();
  const { settings, updateSettings } = useGame();
  const t = useT();
  return (
    <header className="topbar">
      <button type="button" className="sq-btn" aria-label={t.menu} onClick={() => openSheet("menu")}>
        <Sprite name="iconMenu" scale={2} />
      </button>
      <div className="topbar-title">{children}</div>
      <div className="topbar-actions">
        <button
          type="button"
          className="sq-btn"
          aria-label={t.soundEffects}
          aria-pressed={settings.sound}
          onClick={() => {
            const on = !settings.sound;
            updateSettings({ sound: on });
            if (on) sounds.prime();
          }}
        >
          <Sprite name={settings.sound ? "iconSoundOn" : "iconSoundOff"} scale={2} />
        </button>
        <button type="button" className="sq-btn" aria-label={t.settings} onClick={() => openSheet("settings")}>
          <Sprite name="iconGear" scale={2} />
        </button>
      </div>
    </header>
  );
}
