/** The values in `path` when it has the shape of `pattern`, such as `clients/:id`. */
export function matchPath(pattern: string, path: string): Record<string, string> | undefined {
  const [names, parts] = [pattern.split('/'), path.split('/')];
  if (names.length !== parts.length) return undefined;
  const values: Record<string, string> = {};
  for (const [index, name] of names.entries()) {
    if (name.startsWith(':') && parts[index]) values[name.slice(1)] = parts[index];
    else if (name !== parts[index]) return undefined;
  }
  return values;
}
