export function reorderById<T extends { id: string }>(
  items: T[],
  fromId: string,
  toId: string,
): T[] | null {
  const fromIndex = items.findIndex((row) => row.id === fromId);
  const toIndex = items.findIndex((row) => row.id === toId);
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return null;
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved!);
  return next;
}

export function dragIdFromDataTransfer(data: DataTransfer): string | null {
  const id = data.getData('text/plain').trim();
  return id || null;
}