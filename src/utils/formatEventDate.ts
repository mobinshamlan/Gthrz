const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "8 PM", "8:30 PM" */
export function formatTime(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const clock = minutes === 0 ? String(hours % 12 || 12) : `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}`;
  return `${clock} ${hours >= 12 ? "PM" : "AM"}`;
}

/** Whole days between today and the date, by calendar day. */
export function daysFromToday(date: Date, now = new Date()): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((day(date) - day(now)) / 86_400_000);
}

function dayName(date: Date, long: boolean): string {
  const days = daysFromToday(date);
  if (days === 0) return date.getHours() >= 17 ? "Tonight" : "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  const year = date.getFullYear() === new Date().getFullYear() || Math.abs(days) < 180 ? "" : ` ${date.getFullYear()}`;
  return `${(long ? LONG_DAYS : DAYS)[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}${year}`;
}

/** For an event's own page: "Tomorrow, 9 PM", "Saturday 2 Jan, 8 PM". */
export function formatEventDate(dateTime: string): string {
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return dateTime;
  return `${dayName(date, true)}, ${formatTime(date)}`;
}

/** For lists: "Tomorrow, 9 PM", "Sat 2 Jan, 8 PM". */
export function formatEventDateForCards(dateTime: string): string {
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return dateTime;
  return `${dayName(date, false)}, ${formatTime(date)}`;
}

/** For messages other people read later, where "tomorrow" would be wrong: "Sat 2 Jan, 8 PM". */
export function formatEventDateForSharing(dateTime: string): string {
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return dateTime;
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}, ${formatTime(date)}`;
}
