// A source line in Urdu. Verses, surahs and hadith numbers are written in Urdu, because players
// look them up by number in any edition. Books, authors and web addresses stay as they are, in
// English letters: that is how a player finds that very edition or page.

/** Hadith collections cited by number, by the ways the bank writes their names. */
const COLLECTIONS: [RegExp, string][] = [
  [/^(?:Sahih )?al-Bukhari/i, "صحیح بخاری"],
  [/^(?:Sahih )?Muslim/i, "صحیح مسلم"],
  [/^(?:Sunan Abi|Abu) Dawud/i, "سنن ابی داؤد"],
  [/^(?:Jami' (?:al|at)-|al-)Tirmidhi/i, "جامع ترمذی"],
  [/^(?:Sunan )?(?:al|an)-Nasa'i/i, "سنن نسائی"],
  [/^(?:Sunan )?Ibn Majah/i, "سنن ابن ماجہ"],
];

const NUMBERS = /^\d+(?:[-–]\d+)?(?:, \d+(?:[-–]\d+)?)*$/;
const VERSES = /^\d+:\d+(?:[-–]\d+)?(?:, \d+(?::\d+)?(?:[-–]\d+)?)*$/;

function partInUrdu(part: string): string | null {
  if (VERSES.test(part)) return part.replaceAll(", ", "، ");
  // "Qur'an 16:69", or a surah's name before its number ("Al-Nahl 16:69"); not "Ibn Kathir on 9:2".
  const verse = /^Qur'an (\d+(?::.+)?)$/.exec(part)?.[1] ?? /^(?!Ibn |Abu )[A-Z][A-Za-z' -]+(?<! on) (\d+:.+)$/.exec(part)?.[1];
  if (verse && (VERSES.test(verse) || NUMBERS.test(verse))) return `قرآن ${verse.replaceAll(", ", "، ")}`;
  const surah = /^Surah (\d+)$/.exec(part)?.[1];
  if (surah) return `سورت ${surah}`;
  for (const [name, urdu] of COLLECTIONS) {
    const rest = name.exec(part) && part.replace(name, "").trim();
    if (rest && NUMBERS.test(rest)) return `${urdu} ${rest.replaceAll(", ", "، ")}`;
  }
  return null;
}

const DEATH_YEARS: [RegExp, string][] = [
  [/\s*Years are the authors' death years AH\.$/, "سال مصنفین کی وفات کے ہجری سال ہیں۔"],
  [/\s*(?:Years are death|Death) years AH\.$/, "سال وفات کے ہجری سال ہیں۔"],
];

/** The source in parts: what is said in Urdu before and after, and the names between them as they are written. */
export function sourceUr(source: string): { before: string; names: string; after: string } {
  const parts = source.replace(/\.$/, "").split(/; | and /).map(partInUrdu);
  if (parts.every((p) => p !== null)) return { before: parts.join("؛ "), names: "", after: "" };
  let names = source;
  let before = "";
  let after = "";
  if (names.startsWith("Check in: ")) {
    before = "ان میں دیکھیں:";
    names = names.slice("Check in: ".length);
  }
  for (const [pattern, urdu] of DEATH_YEARS) {
    if (pattern.test(names)) {
      names = names.replace(pattern, "");
      after = urdu;
      break;
    }
  }
  return { before, names, after };
}
