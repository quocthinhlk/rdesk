// A one-shot message for the login page ("signed out", "session expired"). Kept outside router
// state because the auth guard, not the caller, performs the redirect.
export type Notice = 'expired' | 'signedOut';

let pending: Notice | undefined;

export function setNotice(n: Notice) {
  pending = n;
}

export function peekNotice(): Notice | undefined {
  return pending;
}

export function clearNotice() {
  pending = undefined;
}
