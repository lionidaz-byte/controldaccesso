const weekdays = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function currentOffset(timeZone, date = new Date()) {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'longOffset',
    hour: '2-digit'
  }).format(date);
  const match = label.match(/GMT([+-]\d{2}:\d{2})/);
  return match ? match[1] : '-06:00';
}

export function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const bag = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  let hour = Number(bag.hour);
  if (hour === 24) hour = 0;
  return {
    day: weekdays[bag.weekday] ?? 0,
    minutes: hour * 60 + Number(bag.minute)
  };
}

function toMinutes(value) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

export function withinSchedule(permission, date, timeZone) {
  const { day, minutes } = getZonedParts(date, timeZone);
  if (!permission.days.includes(day)) return false;
  const start = toMinutes(permission.startTime);
  const end = toMinutes(permission.endTime);
  if (start <= end) return minutes >= start && minutes <= end;
  return minutes >= start || minutes <= end;
}

export function zonedStartOfDay(timeZone, date = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
  return new Date(`${day}T00:00:00${currentOffset(timeZone, date)}`);
}

export function parseDateInput(value, { endOfDay = false, timeZone }) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const time = endOfDay ? '23:59:59' : '00:00:00';
    return new Date(`${value}T${time}${currentOffset(timeZone)}`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw httpErrorSafe('Fecha inválida');
  return date;
}

function httpErrorSafe(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}
