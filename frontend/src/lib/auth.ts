const TOKEN_KEY = "hms_access_token";
const REMEMBER_KEY = "hms_remember_me";

export function isRemembered(): boolean {
  if (typeof window === "undefined") return true;
  const flag = window.localStorage.getItem(REMEMBER_KEY);
  if (flag === "1") return true;
  if (flag === "0") return false;
  return window.sessionStorage.getItem(TOKEN_KEY) === null;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(TOKEN_KEY) ??
    window.sessionStorage.getItem(TOKEN_KEY)
  );
}

export function saveToken(token: string, remember = isRemembered()): void {
  if (remember) {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(REMEMBER_KEY, "1");
    return;
  }

  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(REMEMBER_KEY, "0");
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REMEMBER_KEY);
}
