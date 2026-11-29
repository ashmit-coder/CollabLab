const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function randomString(length: number) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Short, URL-friendly board id, e.g. "k3x9-pq7m-2rzt". */
export function newBoardId() {
  return `${randomString(4)}-${randomString(4)}-${randomString(4)}`;
}

/** Unique id for a canvas object. */
export function newObjectId() {
  return `${Date.now().toString(36)}${randomString(8)}`;
}

export const BOARD_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/** Accepts a bare board code or a full board link and returns the board id. */
export function parseBoardInput(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  const fromLink = value.match(/\/board\/([^/?#\s]+)/);
  const id = fromLink ? fromLink[1] : value;
  return BOARD_ID_PATTERN.test(id) ? id : null;
}
