import { randomBytes } from 'node:crypto';

/**
 * ULID: 26 characters, Crockford base32.
 * First 10 chars = creation time in milliseconds, last 16 = random.
 * Because the time comes first, sorting ULIDs as text sorts them by creation
 * time, so the DynamoDB sort key gives "newest first" for free.
 * Spec: https://github.com/ulid/spec
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const ULID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export function ulid(now: number = Date.now()): string {
  let time = '';
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = ALPHABET[t % 32] + time;
    t = Math.floor(t / 32);
  }
  // 80 random bits -> 16 base32 chars (5 bits each)
  const bytes = randomBytes(10);
  let bits = 0n;
  for (const b of bytes) bits = (bits << 8n) | BigInt(b);
  let rand = '';
  for (let i = 0; i < 16; i++) {
    rand = ALPHABET[Number(bits & 31n)] + rand;
    bits >>= 5n;
  }
  return time + rand;
}
