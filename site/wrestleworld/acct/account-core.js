// WrestleWorld 2027 accounts — rules shared by the game (src/data/accounts.js) and the server (online/accounts.js).
// DOM-free, no imports beyond the community text filter, so Node tests and the Worker can load it.
//
// Passwords are never sent as typed. The game stretches them first (PBKDF2-SHA256, CLIENT_ITER rounds, salt = the account's
// own random client salt) and sends only the 32-byte result; the server then hashes THAT again with its own per-account salt
// (PBKDF2-SHA256, SERVER_ITER rounds) and stores only the final hash. Guessing a password from a stolen database costs the
// full CLIENT_ITER + SERVER_ITER per guess; the server's CPU per sign-in stays small (Workers CPU limits).
import { badText, words } from './community-core.js';

export const ACCT_PROTO = 1;
export const CLIENT_ITER = 200000;
export const SERVER_ITER = 20000;
export const CLIENT_SALT_PREFIX = 'ww-acct-v1|';
export const USER_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,19}$/; // 3–20: letters, digits, _ . - (starts with a letter/digit)
export const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9.-]{1,180}\.[A-Za-z]{2,24}$/;
export const PW_MIN = 8, PW_MAX = 200;
export const RECOVERY_ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I
export const RECOVERY_LEN = 20; // 4 groups of 5 = 100 bits
export const REMEMBER_DAYS = 365; // "Keep me signed in": 1-year cookie, refreshed on use
export const SHORT_HOURS = 12; // not remembered: browser-session cookie + server idle limit
export const MAX_SLOTS = 12, MAX_DOC = 4.5 * 1024 * 1024, MAX_ACCOUNT_BYTES = 16 * 1024 * 1024;
const RESERVED = ['admin', 'administrator', 'owner', 'cable', 'gamebycable', 'moderator', 'mod', 'support', 'staff', 'system', 'root', 'wrestleworld', 'official', 'hark', 'null', 'undefined'];

/** username check: null = fine, otherwise a short reason the game shows */
export function checkUsername(u) { const s = String(u == null ? '' : u).trim();
  if (!s) return 'Pick a username.'; if (!USER_RE.test(s)) return 'Usernames are 3–20 letters, numbers, _ . or - (no spaces).';
  if (RESERVED.includes(s.toLowerCase().replace(/[_.-]/g, ''))) return 'That username is reserved. Try another.';
  if (badText(s) || badText(s.replace(/[_.-]+/g, ' ')) || words(s.replace(/[_.-]+/g, '')).some(w => badText(w))) return 'That username isn’t allowed. Try another.';
  return null; }
export function checkEmail(e) { const s = String(e == null ? '' : e).trim(); if (!s) return null; if (s.length > 254 || !EMAIL_RE.test(s)) return 'That email doesn’t look right.'; return null; }
export function checkPassword(p, user) { const s = String(p == null ? '' : p); if (s.length < PW_MIN) return 'Use at least ' + PW_MIN + ' characters for your password.'; if (s.length > PW_MAX) return 'That password is too long.';
  if (user && s.toLowerCase() === String(user).toLowerCase()) return 'Your password can’t be your username.'; return null; }
/** how a login (username or email) is looked up: trimmed + lower-case */
export const normLogin = s => String(s == null ? '' : s).trim().toLowerCase();
export const isEmail = s => String(s || '').includes('@');
export function normRecovery(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
export function prettyRecovery(c) { const n = normRecovery(c); return (n.match(/.{1,5}/g) || []).join('-'); }
export function recoveryShapeOK(c) { const n = normRecovery(c); return n.length === RECOVERY_LEN && [...n].every(ch => RECOVERY_ALPHA.includes(ch)); }
export const b64 = u8 => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
export const unb64 = s => { const t = atob(s); const u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
export const hex = u8 => Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
/** PBKDF2-SHA256 → 32 bytes (WebCrypto: browsers, Workers and Node 18+) */
export async function pbkdf2(secret, salt, iterations) { const S = globalThis.crypto.subtle; const enc = new TextEncoder();
  const k = await S.importKey('raw', typeof secret === 'string' ? enc.encode(secret) : secret, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: typeof salt === 'string' ? enc.encode(salt) : salt, iterations }, k, 256)); }
/** what the game sends instead of the password */
export async function clientKey(password, csalt) { return b64(await pbkdf2(String(password).normalize('NFC'), CLIENT_SALT_PREFIX + csalt, CLIENT_ITER)); }
export async function sha256hex(s) { return hex(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', typeof s === 'string' ? new TextEncoder().encode(s) : s))); }
export function randomId(n = 16, alpha = 'abcdefghijklmnopqrstuvwxyz0123456789') { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return Array.from(a, b => alpha[b % alpha.length]).join(''); }
export const newRecoveryCode = () => prettyRecovery(randomId(RECOVERY_LEN, RECOVERY_ALPHA)); // 32 symbols: 256 % 32 == 0, no bias
