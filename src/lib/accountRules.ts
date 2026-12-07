// What a User ID, name and password may look like. Shared by the forms (for
// their length limits) and by the server, which is what actually enforces them.

export const MAX_USER_ID_LENGTH = 30;
export const MAX_NAME_LENGTH = 60;
export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 100;

/** Looks like one of the site's own internal IDs (STUD_001, GUEST_001). */
export function isReservedUserId(userId: string): boolean {
  return /^(stud|guest)_?\d+$/i.test(userId);
}

/** Anything that isn't text (a number, a list, nothing) counts as empty. */
export function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** A request body as a plain object, whatever was actually sent. */
export async function readBody(req: { json(): Promise<unknown> }): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

/** The message to show if a new account's details aren't acceptable. */
export function newAccountProblem(userId: string, name: string, password: string): string | null {
  if (!userId || !name || !password) return "User ID, name, and password are required.";
  if (userId.length > MAX_USER_ID_LENGTH) return `User ID can be at most ${MAX_USER_ID_LENGTH} characters.`;
  if (isReservedUserId(userId)) return "That User ID is reserved. Please choose another.";
  if (name.length > MAX_NAME_LENGTH) return `Name can be at most ${MAX_NAME_LENGTH} characters.`;
  return passwordProblem(password);
}

export function passwordProblem(password: string, label = "Password"): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `${label} must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password.length > MAX_PASSWORD_LENGTH) return `${label} can be at most ${MAX_PASSWORD_LENGTH} characters.`;
  return null;
}
