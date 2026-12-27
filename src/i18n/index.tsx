"use client";

// The interface language: one central place for every screen's text (messages.tsx), the hook
// that reads it, the first-visit choice, and the page's lang/dir. Levels, scoring and progress are
// the same in every language. Urdu also has the questions and answers in Urdu (src/lib/urdu.ts).

import { useContext, useEffect } from "react";
import { DEPTH_MARKERS, DIVE_TIPS } from "@/data/tips";
import { getCategory, type Answer, type Question } from "@/lib/questions";
import type { Pearl, Stage } from "@/lib/sea";
import { useGame } from "@/components/GameProvider";
import { LanguageContext } from "./context";
import { MESSAGES, type Lang, type Messages } from "./messages";
import { inLanguage, LANGUAGES, type Named } from "./names";
import { MARKERS_AR, TIPS_AR } from "./tipsAr";
import { MARKERS_UR, TIPS_UR } from "./tipsUr";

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
  return inLanguage(t.lang, getCategory(id as Parameters<typeof getCategory>[0]));
}

/** A question's text in the interface language: English unless it has an Arabic or Urdu version. */
export function promptText(t: Messages, question: Pick<Question, "prompt" | "promptAr" | "promptUr">): string {
  return (t.lang === "ar" ? question.promptAr : t.lang === "ur" ? question.promptUr : null) ?? question.prompt;
}

/** The note on a right answer in the player's language: null when there is none, or when its Urdu name already says it. */
export function answerNote(t: Messages, answer: Pick<Answer, "note" | "noteUr">): string | null {
  return (t.lang === "ur" ? (answer.noteUr ?? answer.note) : answer.note) || null;
}

/** An answer's name in the interface language: as the question list has it if there is no Arabic or Urdu. */
export function answerText(t: Messages, answer: Pick<Answer, "text" | "textAr" | "textUr">): string {
  return (t.lang === "ar" ? answer.textAr : t.lang === "ur" ? answer.textUr : null) ?? answer.text;
}

/** A diver's-log line in the interface language. */
export function tipText(t: Messages, tip: (typeof DIVE_TIPS)[number]): string {
  return (t.lang === "ar" ? TIPS_AR : t.lang === "ur" ? TIPS_UR : null)?.[tip.id] ?? tip.text;
}

/** A real-depth marker's label and fact in the interface language. */
export function markerText(t: Messages, marker: (typeof DEPTH_MARKERS)[number]): { label: string; text: string } {
  return (t.lang === "ar" ? MARKERS_AR : t.lang === "ur" ? MARKERS_UR : null)?.[marker.metres] ?? marker;
}

/** A stage's name: English with its Arabic beside it, or the Arabic or Urdu alone. */
export function StageName({ stage }: { stage: Pick<Stage, keyof Named> }) {
  const t = useT();
  if (t.lang !== "en") return <span lang={t.lang}>{inLanguage(t.lang, stage)}</span>;
  return (
    <>
      {stage.name} <span lang="ar">{stage.nameAr}</span>
    </>
  );
}

/** A stage's name as plain text, for sentences and labels. */
export function stageText(t: Messages, stage: Pick<Stage, keyof Named>): string {
  return inLanguage(t.lang, stage);
}

/** A pearl's name as plain text. */
export function pearlText(t: Messages, pearl: Pick<Pearl, keyof Named>): string {
  return inLanguage(t.lang, pearl);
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
 * The first thing a new player sees: English, العربية or اردو. Shown once, until a choice is
 * saved; the choice can be changed later in Settings. Someone with no finished dives is then
 * offered easy mode (EasyOffer); a player from before the language choice is not.
 */
export function LanguageGate() {
  const { settings, settingsLoaded, updateSettings, history } = useGame();
  if (!settingsLoaded || settings.language) return null;
  return (
    <div className="lang-gate" role="dialog" aria-modal="true" aria-labelledby="lang-gate-title">
      <div className="lang-gate-box panel">
        <h2 id="lang-gate-title" className="lang-gate-title">
          {LANGUAGES.map(({ id }) => (
            <span key={id} lang={id} dir={MESSAGES[id].dir}>
              {MESSAGES[id].chooseTitle}
            </span>
          ))}
        </h2>
        <div className="lang-gate-choices">
          {LANGUAGES.map(({ id, name }) => (
            <button key={id} type="button" className="px-btn lang-choice" lang={id} dir={MESSAGES[id].dir} onClick={() => updateSettings({ language: id, ...(history.length === 0 ? { offerEasy: true } : {}) })}>
              {name}
            </button>
          ))}
        </div>
        {LANGUAGES.map(({ id }) => (
          <p key={id} className="lang-gate-hint" lang={id} dir={MESSAGES[id].dir}>
            {MESSAGES[id].chooseHint}
          </p>
        ))}
      </div>
    </div>
  );
}

/** English / العربية / اردو as buttons, for Settings. */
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
        {LANGUAGES.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={current === id}
            className="px-btn px-btn-ghost lang-pick"
            lang={id}
            dir={MESSAGES[id].dir}
            onClick={() => updateSettings({ language: id })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
