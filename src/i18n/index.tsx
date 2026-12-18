"use client";

// The interface language: one central place for every screen's text (messages.tsx), the hook
// that reads it, the first-visit choice, and the page's lang/dir. The language changes only
// the interface: questions, answers, matching, scoring and progress are the same in both.

import { useContext, useEffect } from "react";
import { DEPTH_MARKERS, DIVE_TIPS } from "@/data/tips";
import { getCategory } from "@/lib/questions";
import type { Pearl, Stage } from "@/lib/sea";
import { useGame } from "@/components/GameProvider";
import { LanguageContext } from "./context";
import { MESSAGES, type Lang, type Messages } from "./messages";
import { MARKERS_AR, TIPS_AR } from "./tipsAr";

export type { Lang, Messages };
export { MESSAGES };

/** The chosen language, English until the player has chosen. */
export function useLang(): Lang {
  return useContext(LanguageContext);
}

/** The interface text in the chosen language. */
export function useT(): Messages {
  return MESSAGES[useLang()];
}

/** A category's name in the interface language. */
export function categoryName(t: Messages, id: string): string {
  const c = getCategory(id as Parameters<typeof getCategory>[0]);
  return t.lang === "ar" ? (c.nameAr ?? c.name) : c.name;
}

/** A diver's-log line in the interface language. */
export function tipText(t: Messages, tip: (typeof DIVE_TIPS)[number]): string {
  return t.lang === "ar" ? (TIPS_AR[tip.id] ?? tip.text) : tip.text;
}

/** A real-depth marker's label and fact in the interface language. */
export function markerText(t: Messages, marker: (typeof DEPTH_MARKERS)[number]): { label: string; text: string } {
  return t.lang === "ar" ? (MARKERS_AR[marker.metres] ?? marker) : marker;
}

/** A stage's name: English with its Arabic beside it, or the Arabic alone. */
export function StageName({ stage }: { stage: Pick<Stage, "name" | "nameAr"> }) {
  const t = useT();
  if (t.lang === "ar") return <span lang="ar">{stage.nameAr}</span>;
  return (
    <>
      {stage.name} <span lang="ar">{stage.nameAr}</span>
    </>
  );
}

/** A stage's name as plain text, for sentences and labels. */
export function stageText(t: Messages, stage: Pick<Stage, "name" | "nameAr">): string {
  return t.lang === "ar" ? stage.nameAr : stage.name;
}

/** A pearl's name as plain text. */
export function pearlText(t: Messages, pearl: Pick<Pearl, "name" | "nameAr">): string {
  return t.lang === "ar" ? pearl.nameAr : pearl.name;
}

/** Keeps the page's lang and direction in step with the chosen language. */
export function DocumentLanguage() {
  const lang = useLang();
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = MESSAGES[lang].dir;
  }, [lang]);
  return null;
}

/**
 * The first thing a new player sees: English or العربية. Shown once, until a choice is saved;
 * the choice can be changed later in Settings. Questions stay bilingual either way.
 */
export function LanguageGate() {
  const { settings, settingsLoaded, updateSettings } = useGame();
  if (!settingsLoaded || settings.language) return null;
  return (
    <div className="lang-gate" role="dialog" aria-modal="true" aria-labelledby="lang-gate-title">
      <div className="lang-gate-box panel">
        <h2 id="lang-gate-title" className="lang-gate-title">
          <span lang="en" dir="ltr">
            Choose your language
          </span>
          <span lang="ar" dir="rtl">
            اختر لغتك
          </span>
        </h2>
        <div className="lang-gate-choices">
          <button type="button" className="px-btn lang-choice" lang="en" dir="ltr" onClick={() => updateSettings({ language: "en" })}>
            English
          </button>
          <button type="button" className="px-btn lang-choice" lang="ar" dir="rtl" onClick={() => updateSettings({ language: "ar" })}>
            العربية
          </button>
        </div>
        <p className="lang-gate-hint" lang="en" dir="ltr">
          {MESSAGES.en.chooseHint}
        </p>
        <p className="lang-gate-hint" lang="ar" dir="rtl">
          {MESSAGES.ar.chooseHint}
        </p>
      </div>
    </div>
  );
}

/** English / العربية as two buttons, for Settings. */
export function LanguagePicker() {
  const { settings, updateSettings } = useGame();
  const t = useT();
  const current = settings.language ?? "en";
  return (
    <div className="sheet-section">
      <p className="toggle-label" id="language-label">
        {t.languageLabel}
      </p>
      <p className="toggle-hint">{t.languageHint}</p>
      <div className="lang-picker" role="radiogroup" aria-labelledby="language-label">
        {(["en", "ar"] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={current === l}
            className="px-btn px-btn-ghost lang-pick"
            lang={l}
            dir={MESSAGES[l].dir}
            onClick={() => updateSettings({ language: l })}
          >
            {l === "en" ? "English" : "العربية"}
          </button>
        ))}
      </div>
    </div>
  );
}
