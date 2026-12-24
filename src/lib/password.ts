export type Strength = 'short' | 'common' | 'numbers' | 'personal' | 'easy' | 'okay' | 'good' | 'great';

export const PASSWORD_LENGTH = 8;
export const PASSWORD_MOST = 200;
export const NAME_LENGTH = 12;

// Checked in the browser for quick answers, and again by the server, which decides.
export const isEmail = (value: string) => value.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isUsername = (value: string) => new RegExp(`^[A-Za-z0-9_.-]{3,${NAME_LENGTH}}$`).test(value.trim());

// Guessed first by anyone trying to get in, together with keyboard runs and repeats.
const WORDS = ['password', 'passwort', 'minecraft', 'creeper', 'herobrine', 'welcome', 'letmein', 'iloveyou', 'football', 'baseball', 'princess', 'sunshine', 'superman', 'pokemon', 'monkey', 'dragon', 'master', 'shadow', 'admin', 'login', 'hello', 'steve', 'server', 'gamer', 'love', 'pass'];
const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1q2w3e4r5t6y7u8i9o0p'];
const LOOKALIKES: Record<string, string> = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', $: 's', '5': 's', '7': 't' };

/** How many characters are left to guess once words, runs and repeats count for little. */
function surprises(password: string, personal: string[]): number {
  let rest = password.toLowerCase();
  const plain = [...rest].map((letter) => LOOKALIKES[letter] ?? letter).join('');
  const marked = [...rest];
  for (const word of [...personal, ...WORDS]) {
    for (const text of [rest, plain]) {
      for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) marked.fill('', at + 1, at + word.length);
    }
  }
  rest = marked.join('');
  let count = 0;
  for (let i = 0; i < rest.length; i++) {
    const three = rest.slice(Math.max(0, i - 2), i + 1);
    const run = three.length === 3 && (/^(.)\1\1$/.test(three) || RUNS.some((keys) => keys.includes(three) || [...keys].reverse().join('').includes(three)));
    // A letter after a letter is probably part of a word, so it is easier to guess.
    count += run ? 0.25 : /[a-z]{2}$/.test(three) ? 0.6 : 1;
  }
  return count;
}

/** A quick judgement for the person typing, not a security check: the server must make its own. */
export function judge(password: string, name: string, email: string): Strength {
  if (password.length < PASSWORD_LENGTH) return 'short';
  if (/^\d+$/.test(password)) return 'numbers';
  const personal = [name, email.split('@')[0]].map((text) => text.trim().toLowerCase()).filter((text) => text.length > 2);
  const kinds = [[/[a-z]/, 26], [/[A-Z]/, 26], [/\d/, 10], [/[^a-zA-Z\d]/, 30]] as const;
  const pool = kinds.reduce((sum, [kind, size]) => sum + (kind.test(password) ? size : 0), 0);
  const bits = surprises(password, personal) * Math.log2(pool);
  if (bits >= 66) return 'great';
  if (bits >= 52) return 'good';
  if (bits >= 38) return 'okay';
  const lower = password.toLowerCase();
  if (personal.some((text) => lower.includes(text))) return 'personal';
  return surprises(password, []) <= password.length / 2 ? 'common' : 'easy';
}
