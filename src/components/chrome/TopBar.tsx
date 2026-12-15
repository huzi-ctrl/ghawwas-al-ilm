"use client";

import { sounds } from "@/lib/sound";
import { useGame } from "../GameProvider";
import { Sprite } from "../pixel/PixelArt";
import { useSheets } from "./Sheets";

/** Menu on the left, sound and settings on the right, an optional label between. */
export function TopBar({ children }: { children?: React.ReactNode }) {
  const openSheet = useSheets();
  const { settings, updateSettings } = useGame();
  return (
    <header className="topbar">
      <button type="button" className="sq-btn" aria-label="Menu" onClick={() => openSheet("menu")}>
        <Sprite name="iconMenu" scale={2} />
      </button>
      <div className="topbar-title">{children}</div>
      <div className="topbar-actions">
        <button
          type="button"
          className="sq-btn"
          aria-label="Sound effects"
          aria-pressed={settings.sound}
          onClick={() => {
            const on = !settings.sound;
            updateSettings({ sound: on });
            if (on) sounds.prime();
          }}
        >
          <Sprite name={settings.sound ? "iconSoundOn" : "iconSoundOff"} scale={2} />
        </button>
        <button type="button" className="sq-btn" aria-label="Settings" onClick={() => openSheet("settings")}>
          <Sprite name="iconGear" scale={2} />
        </button>
      </div>
    </header>
  );
}
