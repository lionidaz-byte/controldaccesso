const fallbackZone = 'America/Mexico_City';

export const dayOptions = [
  { id: 1, short: 'L', label: 'Lun' },
  { id: 2, short: 'M', label: 'Mar' },
  { id: 3, short: 'X', label: 'Mié' },
  { id: 4, short: 'J', label: 'Jue' },
  { id: 5, short: 'V', label: 'Vie' },
  { id: 6, short: 'S', label: 'Sáb' },
  { id: 0, short: 'D', label: 'Dom' }
];

export function formatWhen(iso, timeZone = fallbackZone) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('es-MX', {
    timeZone,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

export function formatDay(iso, timeZone = fallbackZone) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('es-MX', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date(iso));
}

export function dateInputValue(iso, timeZone = fallbackZone) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(iso));
}

export function formatValidity(from, until, timeZone = fallbackZone) {
  if (!from && !until) return 'Sin límite';
  if (from && until) return `${formatDay(from, timeZone)} – ${formatDay(until, timeZone)}`;
  if (from) return `Desde ${formatDay(from, timeZone)}`;
  return `Hasta ${formatDay(until, timeZone)}`;
}

export function formatDays(days = []) {
  if (days.length === 7) return 'Todos los días';
  return dayOptions
    .filter((day) => days.includes(day.id))
    .map((day) => day.label)
    .join(' ');
}

export function labelOf(options, id) {
  return options.find((item) => item.id === id)?.label || id;
}
