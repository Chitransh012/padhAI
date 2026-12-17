// When an unverified user signs in, we send them to /verify. Keeping their
// credentials here (memory only, never stored) lets us sign them in straight
// after they enter the code. Lost on page reload, which is fine: they just sign in again.

let pending: { email: string; password: string } | null = null

export function rememberForAfterVerify(email: string, password: string) {
  pending = { email, password }
}

export function takePendingSignIn(email: string) {
  const p = pending
  pending = null
  return p && p.email === email ? p : null
}
