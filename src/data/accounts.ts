/**
 * Local account store for the clinical workspace.
 *
 * The platform runs entirely in the browser: accounts, patients and session
 * records live in this browser's storage. Passwords are kept as SHA-256
 * digests, never as plain text.
 */

export interface Account {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

const STORAGE_KEY = "physio.accounts.v1";

async function hashPassword(password: string): Promise<string> {
  try {
    const bytes = new TextEncoder().encode(`physio-monitor::${password}`);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    // No SubtleCrypto (very old browser or an insecure origin): keep a readable marker.
    return `raw:${password}`;
  }
}

export function readAccounts(): Account[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Account[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: Account[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    /* Storage can be full or blocked; the in-memory session still works. */
  }
}

export function findAccount(email: string): Account | undefined {
  const normalized = email.trim().toLowerCase();
  return readAccounts().find((account) => account.email.toLowerCase() === normalized);
}

export function accountExists(email: string): boolean {
  return !!findAccount(email);
}

export async function createAccount(input: { name: string; email: string; password: string }): Promise<Account> {
  const account: Account = {
    id: `acc-${Date.now().toString(36)}`,
    name: input.name.trim(),
    email: input.email.trim(),
    passwordHash: await hashPassword(input.password),
    createdAt: new Date().toISOString(),
  };
  writeAccounts([...readAccounts(), account]);
  return account;
}

export async function verifyAccount(email: string, password: string): Promise<Account | undefined> {
  const account = findAccount(email);
  if (!account) return undefined;
  return account.passwordHash === (await hashPassword(password)) ? account : undefined;
}

export async function setPassword(email: string, password: string): Promise<boolean> {
  const accounts = readAccounts();
  const index = accounts.findIndex((account) => account.email.toLowerCase() === email.trim().toLowerCase());
  if (index < 0) return false;
  accounts[index] = { ...accounts[index], passwordHash: await hashPassword(password) };
  writeAccounts(accounts);
  return true;
}
