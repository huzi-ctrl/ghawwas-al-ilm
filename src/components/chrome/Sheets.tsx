"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { MAX_UNLISTED_TRIES } from "@/config/rules";
import { LanguagePicker, useT } from "@/i18n";
import { EASY_ANSWER_SECONDS, EASY_READ_SECONDS } from "@/lib/easy";
import { isDiving } from "@/lib/game";
import { GRADES, gradePoints } from "@/lib/grades";
import { calculateDepth, MAX_SCORE, QUESTIONS_PER_GAME } from "@/lib/scoring";
import { sounds } from "@/lib/sound";
import { exportSave, importSave } from "@/lib/storage";
import type { Messages } from "@/i18n/messages";
import { TitleText } from "../game/DiveParts";
import { useGame } from "../GameProvider";
import { useGo } from "../Nav";
import { Sprite } from "../pixel/PixelArt";
import { GRADE_SPRITE } from "../pixel/sprites";
import { QUESTION_COUNT } from "../questionCount";
import { RankLadder } from "../rank/RankParts";

export type SheetName = "menu" | "settings" | "help" | "about" | "ranks" | "privacy";

const SheetContext = createContext<(name: SheetName | null) => void>(() => {});

/** Opens one of the slide-in sheets (or closes it with null). */
export function useSheets(): (name: SheetName | null) => void {
  return useContext(SheetContext);
}

function Sheet({
  open,
  onClose,
  title,
  side = "right",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: "left" | "right";
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const shouldBeOpen = useRef(open);
  const titleId = useId();
  const t = useT();
  useEffect(() => {
    shouldBeOpen.current = open;
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      data-side={side}
      aria-labelledby={titleId}
      onClose={() => {
        // Only a close the player caused (Escape, the backdrop, the close button) closes the
        // sheet; switching from one sheet to another closes the first without that.
        if (shouldBeOpen.current) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-body">
        <header className="sheet-head">
          <h2 id={titleId} className="sheet-title">
            {title}
          </h2>
          <button type="button" className="sq-btn" aria-label={t.close} onClick={onClose}>
            <Sprite name="iconClose" scale={2} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function MenuSheet({ open, onClose, openSheet }: { open: boolean; onClose: () => void; openSheet: (s: SheetName) => void }) {
  const { state, today, todayDaily, dailyInProgress, startDaily, startPractice, leaveDive, showDive } = useGame();
  const go = useGo();
  const t = useT();
  const diving = isDiving(state);
  const then = (fn: () => void) => () => {
    sounds.click();
    onClose();
    fn();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t.menu} side="left">
      <nav className="menu" aria-label={t.gameNav}>
        <button type="button" className="menu-item" onClick={then(() => go("home"))}>
          {t.home}
        </button>
        {diving ? (
          <button type="button" className="menu-item" onClick={then(() => go("game"))}>
            {t.backToYourDive}
          </button>
        ) : todayDaily ? (
          <button
            type="button"
            className="menu-item"
            onClick={then(() => {
              showDive(todayDaily.id);
              go("results");
            })}
          >
            {t.todaysResults}
          </button>
        ) : (
          <button
            type="button"
            className="menu-item"
            disabled={!today}
            onClick={then(() => {
              if (startDaily()) go("game");
            })}
          >
            {today ? t.startDive(today) : t.todaysDive}
          </button>
        )}
        <button
          type="button"
          className="menu-item"
          disabled={diving}
          onClick={then(() => {
            startPractice();
            go("game");
          })}
        >
          {t.practiceDive}
        </button>
        <button type="button" className="menu-item" disabled={diving} onClick={then(() => go("room"))}>
          {t.room.menu}
        </button>
        {diving && !dailyInProgress && (
          <button
            type="button"
            className="menu-item"
            onClick={then(() => {
              leaveDive();
              go("home");
            })}
          >
            {t.leavePractice}
          </button>
        )}
        <hr className="menu-rule" />
        <button type="button" className="menu-item" onClick={() => openSheet("help")}>
          {t.howToPlay}
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("ranks")}>
          {t.ranksAndGrades}
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("settings")}>
          {t.settings}
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("about")}>
          {t.aboutTheAnswers}
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("privacy")}>
          {t.privacy}
        </button>
      </nav>
      {diving && dailyInProgress && <p className="sheet-note">{t.dailyStillOpen}</p>}
    </Sheet>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  const t = useT();
  return (
    <div className="toggle">
      <div>
        <p className="toggle-label" id={id}>
          {label}
        </p>
        <p className="toggle-hint">{hint}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} className="switch" onClick={() => onChange(!on)}>
        <span className="switch-knob" />
        <span className="switch-text" aria-hidden>
          {on ? t.on : t.off}
        </span>
      </button>
    </div>
  );
}

/** Download everything saved as a file, or restore it from one (progress lives only in this browser). */
function Backup() {
  const { reloadSaved } = useGame();
  const t = useT();
  // The message is kept as words to say, not said ones, so it follows a change of language.
  const [message, setMessageWords] = useState<((t: Messages) => string) | null>(null);
  const setMessage = (say: (t: Messages) => string) => setMessageWords(() => say);
  const download = async () => {
    const filename = `ghawwas-al-ilm-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const data = JSON.stringify(exportSave(), null, 1);
    // Inside a Claude artifact the page may not download files itself: the viewer saves them.
    const host = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
    if (host?.use) {
      const downloads = (await host.use("downloads")) as { save(file: { filename: string; data: string }): Promise<unknown> } | null;
      if (downloads) {
        try {
          await downloads.save({ filename, data });
          setMessage((t) => t.backupSaved);
        } catch (error) {
          const code = (error as { code?: string } | null)?.code;
          setMessage((t) => (code === "declined" ? t.backupNotSaved : t.backupCantSave));
        }
        return;
      }
    }
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage((t) => t.backupDownloaded);
  };
  const restore = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = importSave(JSON.parse(await file.text()));
      if (result.ok) {
        reloadSaved();
        setMessage((t) => t.restored(result.dives));
      } else {
        {
          const code = result.code;
          setMessage((t) => t.backupErrors[code]);
        }
      }
    } catch {
      setMessage((t) => t.backupUnreadable);
    }
  };
  return (
    <div className="sheet-section">
      <p className="toggle-label">{t.backupTitle}</p>
      <p className="toggle-hint">{t.backupHint}</p>
      <div className="confirm-actions">
        <button type="button" className="px-btn px-btn-ghost" onClick={() => void download()}>
          {t.downloadBackup}
        </button>
        <label className="px-btn px-btn-ghost file-btn">
          {t.restoreFromFile}
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void restore(e.target.files?.[0])} />
        </label>
      </div>
      {message && (
        <p className="toggle-hint" role="status">
          {message(t)}
        </p>
      )}
    </div>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, updateSettings, history, forgetHistory } = useGame();
  const [confirming, setConfirming] = useState(false);
  const t = useT();
  const close = () => {
    setConfirming(false);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={t.settings}>
      <LanguagePicker />
      <Toggle
        label={t.soundEffects}
        hint={t.soundHint}
        on={settings.sound}
        onChange={(on) => {
          updateSettings({ sound: on });
          if (on) sounds.prime();
        }}
      />
      <Toggle
        label={t.screenLines}
        hint={t.screenLinesHint}
        on={settings.scanlines}
        onChange={(on) => updateSettings({ scanlines: on })}
      />
      <Toggle
        label={t.arabicPrompts}
        hint={t.arabicPromptsHint}
        on={settings.arabic}
        onChange={(on) => updateSettings({ arabic: on })}
      />
      <Toggle
        label={t.easyMode}
        hint={t.easyModeHint(EASY_READ_SECONDS, EASY_ANSWER_SECONDS)}
        on={settings.easy}
        onChange={(on) => updateSettings({ easy: on, offerEasy: false })}
      />
      <div className="sheet-section">
        <p className="toggle-label">{t.yourDivesHere}</p>
        <p className="toggle-hint">{history.length === 0 ? t.nothingSaved : t.divesSaved(history.length)}</p>
        {history.length > 0 &&
          (confirming ? (
            <div className="confirm">
              <p className="toggle-hint">{t.deleteConfirm(history.length)}</p>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="px-btn px-btn-danger"
                  onClick={() => {
                    forgetHistory();
                    setConfirming(false);
                  }}
                >
                  {t.deleteMyDives}
                </button>
                <button type="button" className="px-btn px-btn-ghost" onClick={() => setConfirming(false)}>
                  {t.keepThem}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="px-btn px-btn-ghost" onClick={() => setConfirming(true)}>
              {t.deleteMyDives}
            </button>
          ))}
      </div>
      <Backup />
    </Sheet>
  );
}

function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={t.howToPlay}>
      <ol className="rules">
        <li>{t.rule1(QUESTIONS_PER_GAME)}</li>
        <li>{t.rule2}</li>
        <li>{t.rule3(MAX_SCORE)}</li>
        <li>{t.rule4(MAX_UNLISTED_TRIES)}</li>
        <li>{t.rule5}</li>
      </ol>
      <ul className="grades grades-compact">
        {GRADES.map((g) => (
          <li key={g} className="grades-row" data-grade={g}>
            <Sprite name={GRADE_SPRITE[g]} scale={2} className="grades-emblem" />
            <span className="grades-name">
              <TitleText id={g} />
            </span>
            <span className="grades-points">{t.pts(gradePoints(g))}</span>
            <span className="grades-depth">{t.metres(calculateDepth(gradePoints(g)))}</span>
          </li>
        ))}
      </ul>
      <p className="sheet-note">{t.helpNote(QUESTIONS_PER_GAME, QUESTION_COUNT)}</p>
    </Sheet>
  );
}

function RanksSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { rankProgress } = useGame();
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={t.ranksAndGrades}>
      <RankLadder points={rankProgress.points} />
    </Sheet>
  );
}

function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api } = useGame();
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={t.aboutTheAnswers}>
      <p className="sheet-text">{t.about1(QUESTION_COUNT)}</p>
      <p className="sheet-text">{t.about2(api?.checker ? (api.checkerSearches === false ? "noSearch" : "search") : "none")}</p>
      <p className="sheet-text">{t.about3}</p>
      <p className="sheet-text">{t.about4}</p>
      <p className="sheet-text">{t.about5}</p>
      <p className="sheet-text">{t.about6}</p>
    </Sheet>
  );
}

/** What the game keeps and sends, in plain words. Keep it true to the code (storage.ts, remote.ts, worker/). */
/** Forwarded by the Worker to the site's owners (worker/mail.ts, MAIL_FORWARD_TO). */
const PRIVACY_CONTACT = "privacy@ghawwas-al-ilm.co.uk";

function PrivacySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api, settings, updateSettings } = useGame();
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={t.privacy}>
      <p className="sheet-text">{t.privacyIntro}</p>
      {api ? (
        <>
          <p className="sheet-text">{t.privacyKept}</p>
          <p className="sheet-text">
            {api.checker ? t.privacyChecker(api.checkerService || null, api.checkerSearches !== false, api.checkerService === "Google's Gemini") + " " : ""}
            {api.checker && api.checkerBackup ? t.privacyBackup(api.checkerBackup) + " " : ""}
            {t.privacyAbuse}
          </p>
          <p className="sheet-text">{t.privacyGroups}</p>
          <p className="sheet-text">{t.privacyStrings}</p>
          <p className="sheet-text">{t.privacyTally}</p>
          <p className="sheet-text">{t.privacyVisits}</p>
          <Toggle label={t.countMe} hint={t.countMeHint} on={settings.counted} onChange={(on) => updateSettings({ counted: on })} />
          <p className="sheet-text">{t.privacyErrors}</p>
          <p className="sheet-text">{t.privacyContact(<a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a>)}</p>
        </>
      ) : (
        <p className="sheet-text">{t.privacyOffline}</p>
      )}
      <p className="sheet-text">{t.privacyChallenge}</p>
      {t.lang !== "en" && <p className="sheet-note">{t.privacyEnglishPrevails}</p>}
    </Sheet>
  );
}

/** Holds the sheets and lets any screen open them. */
export function SheetProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<SheetName | null>(null);
  const close = () => setOpen(null);
  return (
    <SheetContext.Provider value={setOpen}>
      {children}
      <MenuSheet open={open === "menu"} onClose={close} openSheet={setOpen} />
      <SettingsSheet open={open === "settings"} onClose={close} />
      <HelpSheet open={open === "help"} onClose={close} />
      <AboutSheet open={open === "about"} onClose={close} />
      <RanksSheet open={open === "ranks"} onClose={close} />
      <PrivacySheet open={open === "privacy"} onClose={close} />
    </SheetContext.Provider>
  );
}
