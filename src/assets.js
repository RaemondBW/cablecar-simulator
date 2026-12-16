// The optional standalone build embeds these same files as data URLs.
export function asset(path) {
  return globalThis.cableCarFiles?.[path] ?? import.meta.env.BASE_URL + path
}
