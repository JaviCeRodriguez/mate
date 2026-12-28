type Shortcut = Pick<
  KeyboardEvent,
  "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey"
>;

export function isBrowserShortcut(event: Shortcut): boolean {
  if (event.key === "F12") return true;
  if ((!event.ctrlKey && !event.metaKey) || event.altKey) return false;
  const key = event.key.toLowerCase();
  if (event.shiftKey) return ["i", "j", "c", "r", "n", "t"].includes(key);
  return ["j", "i", "r", "u", "l", "h", "n", "t"].includes(key);
}
