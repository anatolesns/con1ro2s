/** File name without folder nor extension, for labels. */
export function fileName(path: string) {
  return (
    path
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[^.]+$/, "") ?? path
  );
}

/** Last folder of a path, for labels. */
export function folderName(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

/** Path of `file` inside `folder`, without the extension. */
export function relativeName(folder: string, file: string) {
  const inside = file.startsWith(folder) ? file.slice(folder.length).replace(/^[\\/]+/, "") : file;
  return inside.replace(/\.[^.\\/]+$/, "");
}
