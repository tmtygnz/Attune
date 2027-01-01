export const automatic = "openrouter/free";
export function freeModel(id: unknown): id is string {
  return (
    typeof id === "string" &&
    (id === automatic || /^[a-z0-9_.-]+\/[a-z0-9_.-]+:free$/i.test(id))
  );
}
