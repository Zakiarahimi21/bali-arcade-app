// Password rules shared by the browser (live feedback) and the server (the
// authoritative check). Pure JavaScript - no Node-only imports.

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

const COMMON = new Set(
  `password password1 password123 passw0rd qwerty qwerty123 qwertyuiop 123456 1234567
  12345678 123456789 1234567890 111111 000000 abc123 iloveyou admin admin123 letmein
  welcome welcome1 monkey dragon football baseball master sunshine princess login
  baliarcade bali-arcade baliarcade123 changeme trustno1 whatever zaq12wsx 1q2w3e4r
  p@ssw0rd p@ssword passw0rd1 qazwsx asdfghjkl asdfgh zxcvbnm superman michael shadow`
    .split(/\s+/)
    .filter(Boolean),
);

function stripped(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function hasSequence(value) {
  const v = value.toLowerCase();
  const seqs = ["abcdefgh", "qwertyui", "asdfghjk", "zxcvbnm", "01234567", "12345678", "23456789", "98765432"];
  return seqs.some((seq) => v.includes(seq));
}

/**
 * Validate a candidate password.
 * @param {string} password
 * @param {{ email?: string, name?: string }} context personal data it must not contain
 * @returns {{ ok: boolean, errors: string[], score: number }} score is 0-4
 */
export function checkPassword(password, context = {}) {
  const value = typeof password === "string" ? password : "";
  const errors = [];

  if (value.length < PASSWORD_MIN) {
    errors.push(`Use at least ${PASSWORD_MIN} characters.`);
  }
  if (value.length > PASSWORD_MAX) {
    errors.push(`Use at most ${PASSWORD_MAX} characters.`);
  }

  const compact = stripped(value);
  // Common words with a few digits tacked on ("Password123456") are just as
  // guessable as the word itself.
  const commonBase = [...COMMON].some(
    (word) => word.length >= 5 && compact.startsWith(stripped(word)) && compact.length - stripped(word).length <= 8 && /^[0-9]*$/.test(compact.slice(stripped(word).length)),
  );
  if (COMMON.has(value.toLowerCase()) || COMMON.has(compact) || commonBase) {
    errors.push("This password is too common.");
  }
  if (value && /^(.)\1+$/.test(value)) {
    errors.push("Do not repeat a single character.");
  }
  if (hasSequence(value)) {
    errors.push("Avoid keyboard or number sequences.");
  }

  const emailLocal = stripped(String(context.email || "").split("@")[0]);
  if (emailLocal.length >= 4 && compact.includes(emailLocal)) {
    errors.push("Do not include your email name in the password.");
  }
  const nameParts = String(context.name || "")
    .toLowerCase()
    .split(/\s+/)
    .map(stripped)
    .filter((part) => part.length >= 4);
  if (nameParts.some((part) => compact.includes(part))) {
    errors.push("Do not include your name in the password.");
  }

  // Strength estimate for the UI meter (length first, then variety).
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  const unique = new Set(value).size;
  let score = 0;
  if (value.length >= PASSWORD_MIN) score += 1;
  if (value.length >= 16) score += 1;
  if (classes >= 3 && unique >= 8) score += 1;
  if (value.length >= 20 && classes >= 2) score += 1;
  if (errors.length) score = Math.min(score, 1);

  return { ok: errors.length === 0, errors, score };
}
