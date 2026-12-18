"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { MAX_UNLISTED_TRIES } from "@/config/rules";
import { isDiving } from "@/lib/game";
import { GRADES, gradePoints } from "@/lib/grades";
import { calculateDepth, MAX_SCORE, QUESTIONS_PER_GAME } from "@/lib/scoring";
import { formatMetres } from "@/lib/sea";
import { sounds } from "@/lib/sound";
import { exportSave, importSave } from "@/lib/storage";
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
          <button type="button" className="sq-btn" aria-label="Close" onClick={onClose}>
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
  const diving = isDiving(state);
  const then = (fn: () => void) => () => {
    sounds.click();
    onClose();
    fn();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Menu" side="left">
      <nav className="menu" aria-label="Game">
        <button type="button" className="menu-item" onClick={then(() => go("home"))}>
          Home
        </button>
        {diving ? (
          <button type="button" className="menu-item" onClick={then(() => go("game"))}>
            Back to your dive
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
            Today&rsquo;s results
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
            {today ? `Start dive #${today}` : "Today’s dive"}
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
          Practice dive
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
            Leave this practice dive
          </button>
        )}
        <hr className="menu-rule" />
        <button type="button" className="menu-item" onClick={() => openSheet("help")}>
          How to play
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("ranks")}>
          Ranks and grades
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("settings")}>
          Settings
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("about")}>
          About the answers
        </button>
        <button type="button" className="menu-item" onClick={() => openSheet("privacy")}>
          Privacy
        </button>
      </nav>
      {diving && dailyInProgress && <p className="sheet-note">Today&rsquo;s dive is still open. Finish it to start a practice dive.</p>}
    </Sheet>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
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
          {on ? "On" : "Off"}
        </span>
      </button>
    </div>
  );
}

/** Download everything saved as a file, or restore it from one (progress lives only in this browser). */
function Backup() {
  const { reloadSaved } = useGame();
  const [message, setMessage] = useState<string | null>(null);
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
          setMessage("Backup saved. Keep the file somewhere safe.");
        } catch (error) {
          const code = (error as { code?: string } | null)?.code;
          setMessage(code === "declined" ? "The backup was not saved." : "This view can't save files. Open the game in a browser to download a backup.");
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
    setMessage("Backup downloaded. Keep the file somewhere safe.");
  };
  const restore = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = importSave(JSON.parse(await file.text()));
      if (result.ok) {
        reloadSaved();
        setMessage(`Restored ${result.dives} ${result.dives === 1 ? "dive" : "dives"} from the backup.`);
      } else {
        setMessage(result.error);
      }
    } catch {
      setMessage("That file could not be read as a backup.");
    }
  };
  return (
    <div className="sheet-section">
      <p className="toggle-label">Back up your progress</p>
      <p className="toggle-hint">Your dives and rank live only in this browser. Download a backup to move them to another device or browser.</p>
      <div className="confirm-actions">
        <button type="button" className="px-btn px-btn-ghost" onClick={() => void download()}>
          Download backup
        </button>
        <label className="px-btn px-btn-ghost file-btn">
          Restore from a file
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void restore(e.target.files?.[0])} />
        </label>
      </div>
      {message && (
        <p className="toggle-hint" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, updateSettings, history, forgetHistory } = useGame();
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setConfirming(false);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="Settings">
      <Toggle
        label="Sound effects"
        hint="Short 8-bit sounds for the countdown and your answers."
        on={settings.sound}
        onChange={(on) => {
          updateSettings({ sound: on });
          if (on) sounds.prime();
        }}
      />
      <Toggle
        label="Screen lines"
        hint="Faint lines across the screen, like an old monitor."
        on={settings.scanlines}
        onChange={(on) => updateSettings({ scanlines: on })}
      />
      <Toggle
        label="Arabic prompts"
        hint="Show each question in Arabic under the English."
        on={settings.arabic}
        onChange={(on) => updateSettings({ arabic: on })}
      />
      <div className="sheet-section">
        <p className="toggle-label">Your dives on this device</p>
        <p className="toggle-hint">
          {history.length === 0
            ? "Nothing saved yet. Your dives stay in this browser; there is no account."
            : `${history.length} ${history.length === 1 ? "dive" : "dives"} saved in this browser. There is no account.`}
        </p>
        {history.length > 0 &&
          (confirming ? (
            <div className="confirm">
              <p className="toggle-hint">
                Delete all {history.length} dives, today&rsquo;s result, your streak and your rank progress?
              </p>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="px-btn px-btn-danger"
                  onClick={() => {
                    forgetHistory();
                    setConfirming(false);
                  }}
                >
                  Delete my dives
                </button>
                <button type="button" className="px-btn px-btn-ghost" onClick={() => setConfirming(false)}>
                  Keep them
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="px-btn px-btn-ghost" onClick={() => setConfirming(true)}>
              Delete my dives
            </button>
          ))}
      </div>
      <Backup />
    </Sheet>
  );
}

function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How to play">
      <ol className="rules">
        <li>
          You start aboard the dhow. Each dive has {QUESTIONS_PER_GAME} questions, each with many right answers: 3 seconds to read,
          then 25 seconds of breath to type one answer. You can skip a question.
        </li>
        <li>
          Type in English, in transliteration or in Arabic script: <em>Uthman</em>, <em>&lsquo;Uthmān</em> and <span lang="ar">عثمان</span>{" "}
          all count, and small typos are forgiven.
        </li>
        <li>
          A right answer gets a grade from how rare it is, and the grade decides its points and how far you sink: 10 metres a point,
          up to {MAX_SCORE} points in a dive.
        </li>
        <li>
          A wrong answer tells you why, and you may try again while your breath lasts. An answer we don&rsquo;t have on our list is
          checked when the site has an answer checker, and your breath is paused while it is being checked, and for a few seconds
          while you read why an answer wasn&rsquo;t accepted (until you start typing again). If it can&rsquo;t be
          checked, it is kept for a person to review and is not counted as wrong. Each question takes {MAX_UNLISTED_TRIES} tries that
          aren&rsquo;t accepted, whether wrong or checked; the last one ends the question. If your breath runs out with an answer typed but not sent, it is checked as if you had sent it. Pressing back during a question asks before you leave.
        </li>
        <li>Your total decides how deep you go and the pearl you surface with. Your scholarly rank is the average grade of your answers that scored.</li>
      </ol>
      <ul className="grades grades-compact">
        {GRADES.map((g) => (
          <li key={g} className="grades-row" data-grade={g}>
            <Sprite name={GRADE_SPRITE[g]} scale={2} className="grades-emblem" />
            <span className="grades-name">
              <TitleText id={g} />
            </span>
            <span className="grades-points">{gradePoints(g)} pts</span>
            <span className="grades-depth">{formatMetres(calculateDepth(gradePoints(g)))}</span>
          </li>
        ))}
      </ul>
      <p className="sheet-note">
        Today&rsquo;s dive is the same {QUESTIONS_PER_GAME} questions for everyone and can be played once; a new one opens at midnight.
        Practice dives are unlimited and draw from all {QUESTION_COUNT} questions.
      </p>
    </Sheet>
  );
}

function RanksSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { rankProgress } = useGame();
  return (
    <Sheet open={open} onClose={onClose} title="Ranks and grades">
      <RankLadder points={rankProgress.points} />
    </Sheet>
  );
}

function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api } = useGame();
  return (
    <Sheet open={open} onClose={onClose} title="About the answers">
      <p className="sheet-text">
        All {QUESTION_COUNT} questions are drafts. Every accepted answer carries a source (a verse, a hadith number, a book or a date),
        and none should be treated as settled until qualified scholars have reviewed them.
      </p>
      <p className="sheet-text">
        No list can hold every right answer. When you give one we don&rsquo;t have,{" "}
        {api?.checker
          ? api.checkerSearches === false
            ? "an automatic answer checker (an AI) judges it provisionally from what it knows. It accepts an answer only when it is sure; anything it is unsure of, and any answer it rates as known only to specialists, goes to a person to review."
            : "an automatic answer checker (an AI that searches the web) looks for reliable sources and decides provisionally. Its verdicts are labelled as such, and a person reviews them before they are relied on."
          : "it is kept for a person to review. On sites with an answer checker, an AI searches for sources and decides provisionally first."}{" "}
        A missing answer is never marked wrong for that alone.
      </p>
      <p className="sheet-text">
        How rare each answer is was judged once, when it was added, and it never changes: the same answer is always worth the
        same points, whoever gives it and however often it is given. An answer accepted later, by the answer checker or a
        reviewer, is given its rarity once, when it is accepted.
      </p>
      <p className="sheet-text">
        The titles Layman, Student of Knowledge, Scholar, Mufti, Grand Mufti and Shaykh al-Islam are game labels for how rare an answer
        is and how far you have come. They are not religious qualifications or scholarly credentials.
      </p>
      <p className="sheet-text">
        The pearls are real grades from the Gulf pearl trade, except Durrat al-ʿIlm, a legendary pearl invented for the game. The
        rare-answer format is inspired by daily diving word games; the artwork, questions and code here are original.
      </p>
    </Sheet>
  );
}

/** What the game keeps and sends, in plain words. Keep it true to the code (storage.ts, remote.ts, worker/). */
/** Forwarded by the Worker to the site's owners (worker/mail.ts, MAIL_FORWARD_TO). */
const PRIVACY_CONTACT = "privacy@ghawwas-al-ilm.co.uk";

function PrivacySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api } = useGame();
  return (
    <Sheet open={open} onClose={onClose} title="Privacy">
      <p className="sheet-text">
        There are no accounts, no advertising and no tracking. Your dives, streak, rank and settings are saved in this browser
        only. Settings has a backup you can download, and a button that deletes it all.
      </p>
      {api ? (
        <>
          <p className="sheet-text">
            When you give an answer that is not on a question&rsquo;s list, this site keeps the text you typed and which question
            it was for, so it can be checked and added for everyone. It is not linked to you: no name, account or address is kept
            with it.
          </p>
          <p className="sheet-text">
            {api.checker
              ? `To check such an answer, the site sends the question and your answer, and nothing about you, to an AI service (${api.checkerService || "an AI provider"})${api.checkerSearches === false ? "" : ", which searches the web for sources"}.${api.checkerService === "Google's Gemini" ? " Google may keep what it is sent and use it to improve its products, so do not type anything personal as an answer." : ""} `
              : ""}
            To stop abuse, the site counts how many answers come from each network address in an hour, using a scrambled form of the
            address that changes every day and is not stored in the clear. The counts are cleared out after the hour.
          </p>
          <p className="sheet-text">
            If you make or join a group to dive with friends, the site keeps the group&rsquo;s name, the nickname you choose and
            your daily dive totals (dive number and points, for the last 60 dives). Everyone with the group&rsquo;s code can see
            them. Your device keeps a private key that proves you are in the group; the site stores only a scrambled form of it.
            Leaving a group deletes your nickname and totals from it, and a group with nobody left is deleted.
          </p>
          <p className="sheet-text">
            When you finish a daily dive, its number and your total (for example &ldquo;Dive #3, 145 points&rdquo;) are added to an
            anonymous tally, so the game can tell you how deep you went compared with everyone. Nothing else is sent with it.
          </p>
          <p className="sheet-text">
            If the game hits an error, it may send the error message and the page it happened on (never what you typed) to the
            site&rsquo;s logs, which are kept for a few days. The site is hosted by Cloudflare, which handles requests as any web
            host does.
          </p>
          <p className="sheet-text">
            Questions, or want an answer you typed removed? Write to{" "}
            <a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a> and say which question and what you typed.
          </p>
        </>
      ) : (
        <p className="sheet-text">
          This copy of the game has no server: nothing you type leaves this browser. Answers that are not on a list are kept here,
          awaiting review.
        </p>
      )}
      <p className="sheet-text">
        A challenge link holds only the questions and your score. Whoever you send it to sees those, and nothing else.
      </p>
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
