// Short lines shown during a dive: facts fixed to real depths (shown as the diver passes
// them), and log lines about Gulf pearling, the sea and the game (shown between questions).
// Every fact carries its source; keep new lines short (one breath to read) and sourced.

export interface DepthMarker {
  /** Where the label is drawn, in metres below the surface. */
  metres: number;
  /** The few words drawn in the sea. */
  label: string;
  /** The fact in full. */
  text: string;
  source: string;
}

/** Real depths, marked in the sea as the diver passes them. The game's depths run far deeper than the real Gulf. */
export const DEPTH_MARKERS: readonly DepthMarker[] = [
  {
    metres: 18,
    label: "Gulf pearl divers worked 9–18 m down",
    text: "Gulf pearl divers usually worked about 9–12 m down, and as deep as 18 m, holding their breath for up to two minutes",
    source:
      "“Servants of the Pearl”, Aramco World, September/October 1990; “Pearl diving tradition being kept alive in Qatar”, Al Jazeera, 15 September 2022.",
  },
  {
    metres: 90,
    label: "The Gulf is rarely deeper than this",
    text: "The Gulf itself is rarely deeper than about 90 m",
    source: "Encyclopaedia Britannica, “Persian Gulf”.",
  },
  {
    metres: 200,
    label: "Sunlight fades out around here",
    text: "In the real ocean, hardly any sunlight gets below about 200 m",
    source: "NOAA Ocean Service, “How far does light travel in the ocean?”",
  },
  {
    metres: 1000,
    label: "No sunlight below this depth",
    text: "Below 1,000 m no sunlight arrives: the only light comes from living things",
    source: "NOAA Ocean Exploration, “How far does light travel in the ocean?”",
  },
  {
    metres: 4000,
    label: "The abyss begins",
    text: "Oceanographers call the water below 4,000 m the abyss",
    source: "NOAA Ocean Service: the abyssopelagic zone lies between 4,000 and 6,000 m.",
  },
  {
    metres: 6000,
    label: "Only ocean trenches go deeper",
    text: "Below 6,000 m only the deep ocean trenches go on: the hadal zone",
    source: "NOAA Ocean Exploration; Woods Hole Oceanographic Institution, “Ocean zones”.",
  },
];

/** Absolute water pressure at a depth, as a multiple of the pressure at the surface (seawater). */
export function pressureAt(metres: number): number {
  return Math.round(1 + metres / 10);
}

export type TipKind = "pearling" | "sea" | "quran" | "play";

export interface DiveTip {
  id: string;
  kind: TipKind;
  text: string;
  source: string | null;
}

/** Log lines shown one at a time between questions. */
export const DIVE_TIPS: readonly DiveTip[] = [
  {
    id: "season",
    kind: "pearling",
    text: "The great pearling season, al-ghaws al-kabīr (“the big dive”), ran from June to September.",
    source: "Department of Culture and Tourism – Abu Dhabi, intangible heritage register: “Pearl diving”.",
  },
  {
    id: "saib",
    kind: "pearling",
    text: "Each diver (ghawwāṣ) had a hauler, the saib, who pulled him up by rope when he tugged it.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "fitam",
    kind: "pearling",
    text: "A clip of turtle shell or bone, the fiṭām, kept the diver's nose shut underwater.",
    source: "Department of Culture and Tourism – Abu Dhabi: “Pearl diving”.",
  },
  {
    id: "zubail",
    kind: "pearling",
    text: "A stone tied to a rope, the zubail, carried the diver quickly down to the oyster bed.",
    source: "Department of Culture and Tourism – Abu Dhabi: “Pearl diving”.",
  },
  {
    id: "dayyin",
    kind: "pearling",
    text: "Oysters went into a net basket, the dayyin, hung from the diver's neck.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "khabat",
    kind: "pearling",
    text: "Leather finger guards, the khabaṭ, protected divers from sharp coral and shells.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "dives-a-day",
    kind: "pearling",
    text: "A diver might go down 30 to 50 times in a day, from sunrise to sunset.",
    source: "“Step into the UAE's pearl diving history”, Gulf News; Aramco World, 1990.",
  },
  {
    id: "nahham",
    kind: "pearling",
    text: "The nahhām sang the crew's work songs and poems, and the crew sang back.",
    source: "“الغوص.. رجال في مواجهة المخاطر وطلب الرزق”, Emarat Al Youm, 1 August 2024.",
  },
  {
    id: "nakhuda",
    kind: "pearling",
    text: "The nākhudhah led the boat and divided each season's earnings among the crew.",
    source: "Emarat Al Youm, 1 August 2024.",
  },
  {
    id: "radif",
    kind: "pearling",
    text: "Boys of about 10 to 14, the raḍīf, helped the haulers and learned to dive.",
    source: "“تجارة اللؤلؤ في الإمارات”, El Watan News.",
  },
  {
    id: "tawwash",
    kind: "pearling",
    text: "Pearl merchants, the ṭawwāsh, sailed between the boats to buy pearls at sea.",
    source: "Bahrain Tourism and Exhibitions Authority, “Pearling”; al-Madina, “الطواشون”.",
  },
  {
    id: "sieves",
    kind: "pearling",
    text: "Merchants sorted pearls by size with a nest of brass sieves; each sieve is a ṭāsah.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "silent-bidding",
    kind: "pearling",
    text: "Pearls were sold by silent bidding: buyer and seller signalled with their fingers under a cloth.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "drying",
    kind: "pearling",
    text: "Oysters were left on deck for two or three days before opening. Some days brought up no pearl at all.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "words",
    kind: "pearling",
    text: "Gulf Arabic has many words for pearl: luʾluʾ, dānah, ḥaṣbah and more.",
    source: "“Servants of the Pearl”, Aramco World, 1990.",
  },
  {
    id: "unesco",
    kind: "pearling",
    text: "Bahrain's pearling path, with three oyster beds and seventeen buildings in Muharraq, became a UNESCO World Heritage Site in 2012.",
    source: "UNESCO World Heritage Centre, “Pearling, Testimony of an Island Economy” (1364rev).",
  },
  {
    id: "oysters",
    kind: "sea",
    text: "Natural Gulf pearls come from two oysters: Pinctada radiata and Pinctada margaritifera.",
    source: "GIA, “Pearls: Forever Fashionable”.",
  },
  {
    id: "first-source",
    kind: "sea",
    text: "The Arabian Gulf was the world's first known source of natural pearls.",
    source: "GIA, “Pearls: Forever Fashionable”.",
  },
  {
    id: "trade-share",
    kind: "pearling",
    text: "At the start of the 20th century the Gulf handled about 80% of the world's pearl trade.",
    source: "Sultan al-Amimi at the Sharjah International Book Fair, reported in Emarat Al Youm, 8 November 2026.",
  },
  {
    id: "warm-water",
    kind: "sea",
    text: "In summer the Gulf's surface water can reach 36 °C, among the warmest seas on Earth.",
    source: "NOAA JetStream, “Layers of the Ocean”.",
  },
  {
    id: "cultured",
    kind: "pearling",
    text: "Cultured pearls, far cheaper to produce, helped end the great age of Gulf pearling in the 20th century.",
    source: "“البحث عن الثراء في أعماق البحار”, Arabic Post, 4 May 2018.",
  },
  {
    id: "quran-55-22",
    kind: "quran",
    text: "“From the two of them come pearl and coral.” (Qur'an 55:22)",
    source: "Qur'an, Surat al-Raḥmān 55:22 (يَخْرُجُ مِنْهُمَا اللُّؤْلُؤُ وَالْمَرْجَانُ); translation by the game.",
  },
  {
    id: "quran-24-40",
    kind: "quran",
    text: "The Qur'an likens the deepest sea to “darknesses, one above another.” (24:40)",
    source: "Qur'an, Surat al-Nūr 24:40 (ظُلُمَاتٌ بَعْضُهَا فَوْقَ بَعْضٍ); translation by the game.",
  },
  {
    id: "play-depth",
    kind: "play",
    text: "Rarer right answers sink you deeper: 50 m for a Layman answer, 1,000 m for Shaykh al-Islam.",
    source: null,
  },
  {
    id: "play-check",
    kind: "play",
    text: "Not on our list? It goes to the answer checker. If it can't be checked yet it waits for review: it is never marked wrong.",
    source: null,
  },
  {
    id: "play-arabic",
    kind: "play",
    text: "Arabic script and transliteration both count: نافع and Nafi' are the same answer.",
    source: null,
  },
  {
    id: "play-rank",
    kind: "play",
    text: "Your scholarly rank is the average grade of your answers that scored: one rare answer can lift it, a common one can pull it down.",
    source: null,
  },
  {
    id: "play-pearl",
    kind: "play",
    text: "The pearl you bring up is decided by your total score: 60 points for Badlah, 500 for Durrat al-ʿIlm.",
    source: null,
  },
];

/** A tip for a moment of a dive: varies with the dive and the question, the same on a reload. */
export function tipFor(diveSeed: number, round: number): DiveTip {
  const i = Math.abs((diveSeed * 31 + round * 7) % DIVE_TIPS.length);
  return DIVE_TIPS[i];
}
