// Devanagari to natural Roman Hinglish phonetic transliterator
// Preserves Latin words, numbers, and punctuation verbatim while handling
// matras, conjuncts, nukta consonants, anusvara/chandrabindu, and Hindi schwa deletion.

const COMMON_HINGLISH_WORDS: Record<string, string> = {
  "आज": "aaj",
  "हम": "hum",
  "मैं": "main",
  "में": "mein",
  "है": "hai",
  "हैं": "hain",
  "हूँ": "hoon",
  "हु": "hu",
  "हो": "ho",
  "था": "tha",
  "थी": "thi",
  "थे": "the",
  "क्या": "kya",
  "क्यों": "kyun",
  "क्योंकि": "kyunki",
  "कैसे": "kaise",
  "कहाँ": "kahan",
  "कहां": "kahan",
  "कब": "kab",
  "कौन": "kaun",
  "यह": "yeh",
  "ये": "ye",
  "वह": "woh",
  "वो": "wo",
  "और": "aur",
  "या": "ya",
  "लेकिन": "lekin",
  "पर": "par",
  "भी": "bhi",
  "नहीं": "nahi",
  "नही": "nahi",
  "ना": "na",
  "तो": "toh",
  "अगर": "agar",
  "मगर": "magar",
  "बहुत": "bahut",
  "ज्यादा": "zyada",
  "ज़्यादा": "zyada",
  "कम": "kam",
  "अच्छा": "achha",
  "अच्छी": "achhi",
  "अच्छे": "achhe",
  "सही": "sahi",
  "गलत": "galat",
  "बिल्कुल": "bilkul",
  "सिर्फ": "sirf",
  "सिर्फ़": "sirf",
  "देखेंगे": "dekhenge",
  "देखो": "dekho",
  "देखिए": "dekhiye",
  "देखना": "dekhna",
  "बना": "bana",
  "बनाते": "banate",
  "बनाना": "banana",
  "बनाया": "banaya",
  "करना": "karna",
  "करते": "karte",
  "करो": "karo",
  "किया": "kiya",
  "करेंगे": "karenge",
  "कर": "kar",
  "होगा": "hoga",
  "होगी": "hogi",
  "होंगे": "honge",
  "सकता": "sakta",
  "सकते": "sakte",
  "सकती": "sakti",
  "चाहिए": "chahiye",
  "तुम": "tum",
  "आप": "aap",
  "तुम्हारा": "tumhara",
  "आपका": "aapka",
  "आपकी": "aapki",
  "आपके": "aapke",
  "मेरा": "mera",
  "मेरी": "meri",
  "मेरे": "mere",
  "हमारा": "hamara",
  "हमारी": "hamari",
  "हमारे": "hamare",
  "इसका": "iska",
  "इसकी": "iski",
  "इसके": "iske",
  "उसका": "uska",
  "उसकी": "uski",
  "उसके": "uske",
  "उनका": "unka",
  "सब": "sab",
  "सबको": "sabko",
  "कुछ": "kuch",
  "कोई": "koi",
  "हर": "har",
  "अब": "ab",
  "अभी": "abhi",
  "फिर": "phir",
  "तब": "tab",
  "जब": "jab",
  "यहाँ": "yahan",
  "यहां": "yahan",
  "वहाँ": "wahan",
  "वहां": "wahan",
  "एक": "ek",
  "दो": "do",
  "तीन": "teen",
  "चार": "char",
  "पांच": "paanch",
  "पाँच": "paanch",
  "वीडियो": "video",
  "रील": "reel",
  "रील्स": "reels",
  "कैप्शन": "caption",
  "कैप्शन्स": "captions",
  "दोस्त": "dost",
  "दोस्तों": "doston",
  "भाई": "bhai",
  "यार": "yaar",
  "चलिए": "chaliye",
  "चलो": "chalo",
  "शुरू": "shuru",
  "बात": "baat",
  "काम": "kaam",
  "लोग": "log",
  "लोगों": "logon",
  "दुनिया": "duniya",
  "तरीका": "tarika",
  "तरीके": "tarike",
  "चीज": "cheez",
  "चीज़": "cheez",
  "चीज़ें": "cheezein",
  "वक्त": "waqt",
  "समय": "samay",
  "पैसा": "paisa",
  "पैसे": "paise",
  "फ्री": "free",
  "फ़्री": "free",
  "सीखेंगे": "seekhenge",
  "जानते": "jaante",
  "पता": "pata",
  "मिलता": "milta",
  "मिलती": "milti",
  "जाता": "jaata",
  "जाती": "jaati",
  "जाओ": "jao",
  "आओ": "aao",
  "आता": "aata",
  "आया": "aaya",
  "रहा": "raha",
  "रही": "rahi",
  "रहे": "rahe",
  "गया": "gaya",
  "गई": "gayi",
  "गए": "gaye",
  "वाला": "wala",
  "वाली": "wali",
  "वाले": "wale",
  "साथ": "saath",
  "बिना": "bina",
  "लिए": "liye",
  "बाद": "baad",
  "पहले": "pehle",
  "अभीतक": "abhi tak",
  "ज़रूर": "zaroor",
  "जरूर": "zaroor",
  "नमस्ते": "namaste",
  "धन्यवाद": "dhanyawad",
  "शुक्रिया": "shukriya",
  "सबसे": "sabse",
  "ज़िंदगी": "zindagi",
  "जिंदगी": "zindagi",
  "सच": "sach",
  "मज़ा": "maza",
  "मजा": "maza",
  "खतरनाक": "khatarnak",
  "धमाकेदार": "dhamakedar",
  "कमाल": "kamaal",
  "बढ़िया": "badhiya",
  "शानदार": "shandaar",
  "समझ": "samajh",
  "बोल": "bol",
  "सुनो": "suno",
  "याद": "yaad",
  "रखो": "rakho",
  "रखना": "rakhna",
  "देता": "deta",
  "देती": "deti",
  "देते": "dete",
  "लेना": "lena",
  "लेकर": "lekar",
  "दिल": "dil",
  "दिमाग": "dimaag",
  "जवाब": "jawab",
  "सवाल": "sawal",
  "नया": "naya",
  "नई": "nayi",
  "नए": "naye",
  "पुराना": "purana",
  "पूरा": "poora",
  "पूरी": "poori",
  "पूरे": "poore",
  "सिंपल": "simple",
  "प्रो": "pro",
  "क्वालिटी": "quality",
  "एक्सपोर्ट": "export",
  "वायरल": "viral",
  "ट्रिक": "trick",
  "हैक्स": "hacks",
  "टिप्स": "tips",
  "सेकंड": "second",
  "मिनट": "minute",
  "सिस्टम": "system",
  "ब्रांड": "brand",
  "क्रिएटर": "creator",
  "क्रिएटर्स": "creators",
};

const INDEPENDENT_VOWELS: Record<string, string> = {
  "अ": "a",
  "आ": "aa",
  "इ": "i",
  "ई": "ee",
  "उ": "u",
  "ऊ": "oo",
  "ऋ": "ri",
  "ए": "e",
  "ऐ": "ai",
  "ओ": "o",
  "औ": "au",
  "ऑ": "o",
  "ॲ": "ae",
};

const CONSONANTS: Record<string, string> = {
  "क": "k",
  "ख": "kh",
  "ग": "g",
  "घ": "gh",
  "ङ": "ng",
  "च": "ch",
  "छ": "chh",
  "ज": "j",
  "झ": "jh",
  "ञ": "ny",
  "ट": "t",
  "ठ": "th",
  "ड": "d",
  "ढ": "dh",
  "ण": "n",
  "त": "t",
  "थ": "th",
  "द": "d",
  "ध": "dh",
  "न": "n",
  "प": "p",
  "फ": "ph",
  "ब": "b",
  "भ": "bh",
  "म": "m",
  "य": "y",
  "र": "r",
  "ल": "l",
  "ळ": "l",
  "व": "v",
  "श": "sh",
  "ष": "sh",
  "स": "s",
  "ह": "h",
  // Nukta variants
  "क़": "q",
  "ख़": "kh",
  "ग़": "gh",
  "ज़": "z",
  "ड़": "d",
  "ढ़": "dh",
  "फ़": "f",
  "य़": "y",
};

const NUKTA_MAP: Record<string, string> = {
  "क": "q",
  "ख": "kh",
  "ग": "gh",
  "ज": "z",
  "ड": "d",
  "ढ": "dh",
  "फ": "f",
  "य": "y",
};

const MATRAS: Record<string, string> = {
  "ा": "a",
  "ि": "i",
  "ी": "i",
  "ु": "u",
  "ू": "oo",
  "ृ": "ri",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
  "ॉ": "o",
  "ॅ": "e",
};

const VIRAMA = "्";
const NUKTA = "़";
const ANUSVARA = "ं";
const CHANDRABINDU = "ँ";
const VISARGA = "ः";
const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

export function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function transliterateWordToken(word: string): string {
  // Check exact dictionary match first (strip punctuation around it)
  const match = word.match(/^([^\u0900-\u097F]*)([\u0900-\u097F]+)([^\u0900-\u097F]*)$/);
  if (!match) return word;

  const [, leading, core, trailing] = match;
  if (COMMON_HINGLISH_WORDS[core]) {
    return `${leading}${COMMON_HINGLISH_WORDS[core]}${trailing}`;
  }

  const chars = Array.from(core);
  let out = "";

  // Determine tokens for schwa deletion heuristic
  interface Syllable {
    kind: "vowel" | "consonant" | "raw";
    base: string;
    vowel: string | null; // explicit matra or "" when suppressed by virama
    hasInherent: boolean;
    nasal: string;
  }

  const syllables: Syllable[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (DEVANAGARI_DIGITS[ch]) {
      syllables.push({ kind: "raw", base: DEVANAGARI_DIGITS[ch], vowel: "", hasInherent: false, nasal: "" });
      continue;
    }

    if (ch === "।" || ch === "॥") {
      syllables.push({ kind: "raw", base: ".", vowel: "", hasInherent: false, nasal: "" });
      continue;
    }

    if (INDEPENDENT_VOWELS[ch]) {
      syllables.push({ kind: "vowel", base: INDEPENDENT_VOWELS[ch], vowel: "", hasInherent: false, nasal: "" });
      continue;
    }

    if (CONSONANTS[ch]) {
      let base = CONSONANTS[ch];
      if (chars[i + 1] === NUKTA) {
        base = NUKTA_MAP[ch] ?? base;
        i++;
      }

      if (chars[i + 1] === VIRAMA) {
        syllables.push({ kind: "consonant", base, vowel: "", hasInherent: false, nasal: "" });
        i++;
      } else if (MATRAS[chars[i + 1]]) {
        const matra = MATRAS[chars[i + 1]];
        syllables.push({ kind: "consonant", base, vowel: matra, hasInherent: false, nasal: "" });
        i++;
      } else {
        syllables.push({ kind: "consonant", base, vowel: null, hasInherent: true, nasal: "" });
      }
      continue;
    }

    if (ch === ANUSVARA) {
      const prev = syllables[syllables.length - 1];
      const nextCh = chars[i + 1];
      // Use 'm' before labial consonants (p, ph, b, bh, m)
      const isLabial = nextCh && ["प", "फ", "ब", "भ", "म"].includes(nextCh);
      const nasal = isLabial ? "m" : "n";
      if (prev) prev.nasal += nasal;
      else syllables.push({ kind: "raw", base: nasal, vowel: "", hasInherent: false, nasal: "" });
      continue;
    }

    if (ch === CHANDRABINDU) {
      const prev = syllables[syllables.length - 1];
      if (prev) prev.nasal += "n";
      continue;
    }

    if (ch === VISARGA) {
      const prev = syllables[syllables.length - 1];
      if (prev) prev.nasal += "h";
      continue;
    }

    // Unknown char
    syllables.push({ kind: "raw", base: ch, vowel: "", hasInherent: false, nasal: "" });
  }

  // Apply Hindi schwa deletion rules
  for (let i = 0; i < syllables.length; i++) {
    const s = syllables[i];
    if (s.kind !== "consonant") {
      out += s.base + s.nasal;
      continue;
    }

    out += s.base;

    if (s.vowel !== null) {
      out += s.vowel;
    } else if (s.hasInherent) {
      const isLast = i === syllables.length - 1;
      const prev = syllables[i - 1];
      const next = syllables[i + 1];

      // Drop word-final inherent schwa (unless single-consonant word)
      if (isLast && syllables.length > 1) {
        // Keep schwa only if nasalized or preceded by conjunct cluster ending
        const afterCluster = prev && prev.kind === "consonant" && prev.vowel === "" && !prev.hasInherent;
        if (afterCluster || s.nasal.length > 0) {
          out += "a";
        }
      } else if (
        // Drop medial schwa in CVCV patterns (e.g., समझ -> samjh -> keep first a, drop only if followed by vowel-bearing consonant)
        !isLast &&
        i >= 1 &&
        prev &&
        (prev.kind === "vowel" || prev.vowel !== null || prev.hasInherent) &&
        next &&
        next.kind === "consonant" &&
        (next.vowel !== null && next.vowel !== "")
      ) {
        // Keep if previous was consonant cluster
        const prevIsCluster = prev.kind === "consonant" && prev.vowel === "" && !prev.hasInherent;
        if (prevIsCluster || s.nasal.length > 0) {
          out += "a";
        }
      } else {
        out += "a";
      }
    }

    out += s.nasal;
  }

  // Clean common awkward Roman clusters
  out = out
    .replace(/aa$/i, "a")
    .replace(/phh/g, "ph")
    .replace(/chhh/g, "chh")
    .replace(/([aeiou])\1{2,}/g, "$1$1");

  return `${leading}${out}${trailing}`;
}

/**
 * Transliterates Devanagari text into natural Roman Hinglish.
 * Mixed English + Hindi strings preserve all English words untouched.
 */
export function transliterateToHinglish(input: string): string {
  if (!input || !hasDevanagari(input)) return input;
  return input
    .split(/(\s+)/)
    .map((part) => (/\s+/.test(part) ? part : transliterateWordToken(part)))
    .join("");
}
