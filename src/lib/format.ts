export function errorText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

/** El nombre es respaldo-AAAAMMDD-HHMMSS.json. */
export function backupDate(name: string): { long: string; short: string; time: string } | null {
  const match = /respaldo-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(name);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match.map(Number);
  const date = new Date(year, month - 1, day, hour, minute, second);
  if (Number.isNaN(date.getTime())) return null;
  return {
    long: new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" }).format(date),
    short: new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" }).format(date),
    time: new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(date),
  };
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function normalize(text: string): string {
  return text
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
