const MINOR_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "but",
  "by",
  "for",
  "in",
  "nor",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
  "via",
  "vs",
]);

const ROMAN_NUMERALS = new Set([
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
]);

/**
 * Automatically converts text into clean Title Case according to academic formatting standards.
 */
export function toTitleCase(str: string): string {
  if (!str) return "";

  const trimmed = str.trim().replace(/\s+/g, " ");
  const words = trimmed.split(" ");

  return words
    .map((word, index) => {
      // Check for hyphenated words
      if (word.includes("-")) {
        return word
          .split("-")
          .map((part) => capitalizeSingleWord(part, false))
          .join("-");
      }

      // Check if word is already a known Roman numeral
      const upper = word.toUpperCase();
      if (ROMAN_NUMERALS.has(upper)) {
        return upper;
      }

      const lower = word.toLowerCase();
      // Keep minor words lowercase unless first or last word
      if (index > 0 && index < words.length - 1 && MINOR_WORDS.has(lower)) {
        return lower;
      }

      return capitalizeSingleWord(word, true);
    })
    .join(" ");
}

function capitalizeSingleWord(word: string, checkRoman = true): string {
  if (!word) return "";
  const upper = word.toUpperCase();
  if (checkRoman && ROMAN_NUMERALS.has(upper)) {
    return upper;
  }
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}
