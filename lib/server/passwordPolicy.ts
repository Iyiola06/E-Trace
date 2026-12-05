const COMMON = new Set([
  'password', 'password1', 'password12', 'password123', 'passw0rd123', '1234567890', '12345678910', '0123456789',
  'qwertyuiop', 'qwerty12345', 'qwerty123456', 'iloveyou123', 'welcome123', 'welcome1234', 'admin12345', 'administrator',
  'letmein1234', 'changeme123', 'abcdefghij', 'abc1234567', 'nigeria123', 'nigeria2027', 'etrace12345', 'e-trace1234',
]);

/** Returns a message when the password is unacceptable, otherwise null. */
export function passwordProblem(password: string, email = ''): string | null {
  if (password.length < 10) return 'Password must be at least 10 characters.';
  if (password.length > 200) return 'Password is too long.';
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return 'That password is too common. Choose a less guessable one.';
  if (/^(.)\1+$/.test(password)) return 'Password cannot be one repeated character.';
  const local = email.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return 'Password must not contain your email name.';
  return null;
}
