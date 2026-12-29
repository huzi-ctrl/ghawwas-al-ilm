"use client";

import { useEffect, useRef } from "react";
import { EASY_ANSWER_SECONDS, EASY_READ_SECONDS } from "@/lib/easy";
import { ANSWER_MS, isDiving, PREVIEW_MS } from "@/lib/game";
import { useT } from "@/i18n";
import { useGame } from "../GameProvider";

/**
 * A new player's second question, after the language: easy or normal. Asked once, on the boat
 * only, so that a friend's challenge, a Halaqa room or a dive under way comes first. Players
 * from before never have `offerEasy` set (see LanguageGate).
 */
export function EasyOffer() {
  const { state, settings, settingsLoaded, pendingChallenge } = useGame();
  if (!settingsLoaded || !settings.language || !settings.offerEasy || pendingChallenge || isDiving(state)) return null;
  return <EasyOfferDialog />;
}

function EasyOfferDialog() {
  const { updateSettings } = useGame();
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  // The language button that had the focus is gone.
  useEffect(() => box.current?.focus(), []);
  const choose = (easy: boolean) => updateSettings({ easy, offerEasy: false });
  return (
    <div className="lang-gate" role="dialog" aria-modal="true" aria-labelledby="mode-title">
      <div className="lang-gate-box panel" ref={box} tabIndex={-1}>
        <h2 id="mode-title" className="lang-gate-title">
          <span lang={t.lang}>{t.modeTitle}</span>
        </h2>
        <div className="mode-choices">
          <div className="mode-choice">
            <button type="button" className="px-btn px-btn-wide" aria-describedby="mode-easy-hint" onClick={() => choose(true)}>
              {t.easyMode}
            </button>
            <p className="mode-hint" id="mode-easy-hint">
              {t.modeEasyHint(EASY_READ_SECONDS, EASY_ANSWER_SECONDS)}
            </p>
          </div>
          <div className="mode-choice">
            <button type="button" className="px-btn px-btn-ghost px-btn-wide" aria-describedby="mode-normal-hint" onClick={() => choose(false)}>
              {t.normalMode}
            </button>
            <p className="mode-hint" id="mode-normal-hint">
              {t.modeNormalHint(Math.round(PREVIEW_MS / 1000), Math.round(ANSWER_MS / 1000))}
            </p>
          </div>
        </div>
        <p className="lang-gate-hint" lang={t.lang}>
          {t.modeNote}
        </p>
      </div>
    </div>
  );
}
