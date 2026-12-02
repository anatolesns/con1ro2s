/** File name without folder nor extension, for labels. */
export function fileName(path: string) {
  return (
    path
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[^.]+$/, "") ?? path
  );
}
