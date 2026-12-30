export function documentPath(folder, name) {
  const file = String(name ?? "").trim();
  if (!folder || !file || file === "." || file === ".." || file.length > 180 ||
    /[\\/:*?"<>|\x00-\x1f]/u.test(file) || file.endsWith(".") || file.endsWith(" ") ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(file))
    throw new Error("Escribí un nombre de archivo simple dentro del proyecto.");
  return `${folder}${folder.endsWith("/") || folder.endsWith("\\") ? "" : folder.includes("\\") ? "\\" : "/"}${file}`;
}

export async function saveNewDocument(folder, name, content, write, cancelled = () => false) {
  const path = documentPath(folder, name);
  if (content.length > 250000) throw new Error("El documento supera 250 000 caracteres.");
  if (cancelled()) return false;
  await write(path, content, null);
  return true;
}
