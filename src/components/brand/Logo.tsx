import { Sprite } from "../pixel/PixelArt";

/** The title treatment: the pearl-oyster emblem, the name in Kufic Arabic, and its transliteration. */
export function Logo({ as: Tag = "h1", compact = false }: { as?: "h1" | "p"; compact?: boolean }) {
  return (
    <Tag className="logo" data-compact={compact || undefined}>
      <Sprite name="emblem" scale={compact ? 2 : 4} className="logo-emblem" />
      <span className="logo-words">
        <span className="logo-ar" lang="ar" dir="rtl">
          غوّاص العلم
        </span>
        <span className="logo-en">Ghawwas al-Ilm</span>
      </span>
    </Tag>
  );
}
