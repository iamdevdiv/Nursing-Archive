/**
 * Converts a string into proper Title Case.
 * Handles hyphens, Roman numerals (I, II, III, IV, etc.), and small words.
 */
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

export function toTitleCase(str) {
  if (!str || typeof str !== "string") return "";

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
      // Keep minor words lowercase unless it's the first or last word
      if (index > 0 && index < words.length - 1 && MINOR_WORDS.has(lower)) {
        return lower;
      }

      return capitalizeSingleWord(word, true);
    })
    .join(" ");
}

function capitalizeSingleWord(word, checkRoman = true) {
  if (!word) return "";
  const upper = word.toUpperCase();
  if (checkRoman && ROMAN_NUMERALS.has(upper)) {
    return upper;
  }
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}
