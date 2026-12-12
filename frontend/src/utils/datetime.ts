export const HOSPITAL_TIMEZONE = "Asia/Kolkata";

export function formatDateTimeInHospitalTz(isoString: string, tz = HOSPITAL_TIMEZONE): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateOnly(dateString: string): string {
  const [y, m, d] = dateString.split("-").map(Number);
  if (!y || !m || !d) return dateString;
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function getTodayInHospitalTz(tz = HOSPITAL_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function extractLocalDateAndSlot(isoString: string, tz = HOSPITAL_TIMEZONE): {
  date: string;
  slot: string;
} {
  const d = new Date(isoString);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    slot: `${hour}:${map.minute}`,
  };
}

export function buildHospitalSlotIso(dateStr: string, slotHHMM: string): string {
  return `${dateStr}T${slotHHMM}:00+05:30`;
}

export const HALF_HOUR_SLOTS: { value: string; label: string }[] = Array.from({ length: 48 }, (_, idx) => {
  const hours = Math.floor(idx / 2);
  const minutes = idx % 2 === 0 ? "00" : "30";
  const value = `${String(hours).padStart(2, "0")}:${minutes}`;
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const label = `${String(hour12).padStart(2, "0")}:${minutes} ${period}`;
  return { value, label };
});
