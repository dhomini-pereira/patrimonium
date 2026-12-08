const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";

const datePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SAO_PAULO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function partsToDateKey(parts: Intl.DateTimeFormatPart[]): string {
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return year && month && day ? `${year}-${month}-${day}` : "";
}

function parseDateValue(value: string | Date): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const dateOnly = value.match(/^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.000)?Z)?$/);
  if (dateOnly) {
    const [year, month, day] = dateOnly[1].split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day, 12));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function dateKeyInSaoPaulo(value: string | Date = new Date()): string {
  if (typeof value === "string") {
    const dateOnly = value.match(/^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.000)?Z)?$/);
    if (dateOnly) return dateOnly[1];
  }
  const date = parseDateValue(value);
  return date ? partsToDateKey(datePartsFormatter.formatToParts(date)) : "";
}

export function todayDateKeyInSaoPaulo(): string {
  return dateKeyInSaoPaulo(new Date());
}

export function currentMonthInSaoPaulo(): string {
  return todayDateKeyInSaoPaulo().slice(0, 7);
}

export function formatDateInSaoPaulo(value: string | Date): string {
  const key = dateKeyInSaoPaulo(value);
  if (!key) return "Data indisponível";
  const [year, month, day] = key.split("-");
  return `${day}/${month}/${year}`;
}

export function formatDateTimeInSaoPaulo(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  const day = partsToDateKey(datePartsFormatter.formatToParts(date));
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  if (!day) return "Data indisponível";
  const [year, month, dayOfMonth] = day.split("-");
  return `${dayOfMonth}/${month}/${year} às ${time}`;
}

export function formatMonthInSaoPaulo(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, 15, 12));
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIME_ZONE,
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatShortMonthInSaoPaulo(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIME_ZONE,
    month: "short",
  })
    .format(new Date(Date.UTC(year, month - 1, 15, 12)))
    .replace(".", "");
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function addMonthsToKey(monthKey: string, offset: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const monthIndex = year * 12 + month - 1 + offset;
  const nextYear = Math.floor(monthIndex / 12);
  const nextMonth = monthIndex - nextYear * 12 + 1;
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`;
}

export function endOfMonthDateKey(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month, 0, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function calendarDaysBetween(fromDateKey: string, toDateKey: string): number {
  const [fromYear, fromMonth, fromDay] = fromDateKey.split("-").map(Number);
  const [toYear, toMonth, toDay] = toDateKey.split("-").map(Number);
  const from = Date.UTC(fromYear, fromMonth - 1, fromDay, 12);
  const to = Date.UTC(toYear, toMonth - 1, toDay, 12);
  return Math.round((to - from) / 86_400_000);
}

export function parseBrazilianDate(value: string): string | null {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 9999 || month < 1 || month > 12) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
