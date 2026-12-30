export function direction(local: string, remote: string, base: string | null) {
  if (local === remote) return "same";
  if (base === null) {
    if (!local) return "pull";
    if (!remote) return "push";
  }
  if (base === remote) return "push";
  if (base === local && remote) return "pull";
  return "conflict";
}
