export function move(list, from, to) {
  const copy = list.slice();
  if (from >= 0 && to >= 0 && from < list.length && to < list.length)
    copy.splice(to, 0, copy.splice(from, 1)[0]);
  return copy;
}
export function readOrder(json, defaults) {
  let state;
  try {
    state = JSON.parse(json);
  } catch {}
  return Object.fromEntries(
    Object.entries(defaults).map(([group, base]) => {
      const ids = state?.[group];
      const valid =
        Array.isArray(ids) &&
        ids.length === base.length &&
        base.every((id) => ids.includes(id));
      return [group, valid ? ids : base.slice()];
    }),
  );
}
