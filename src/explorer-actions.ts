import { validatePath, type Entry } from "./api";

export function moveDestination(
  source: Entry,
  targetFolder: Entry | null,
): string | null {
  if (targetFolder && !targetFolder.directory) return null;
  const folder = targetFolder?.path ?? "";
  if (
    source.directory &&
    (folder === source.path || folder.startsWith(source.path + "/"))
  )
    return null;
  const destination = folder ? `${folder}/${source.name}` : source.name;
  return destination !== source.path && validatePath(destination)
    ? destination
    : null;
}
