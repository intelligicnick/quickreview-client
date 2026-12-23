export function snapshotJson(value: unknown): string {
  return JSON.stringify(value);
}

export function isSnapshotEqual(a: string, b: string): boolean {
  return a === b;
}