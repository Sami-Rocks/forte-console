const currencyFormat = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 });
const numberFormat = new Intl.NumberFormat('en-GH');
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });

export const money = (value) => Number.isFinite(value) ? currencyFormat.format(value) : '—';
export const number = (value) => Number.isFinite(value) ? numberFormat.format(value) : '—';
export const dateLabel = (value) => dayFormat.format(new Date(value));
export const duration = (value) => !Number.isFinite(value) ? '—' : value >= 60 ? `${Math.floor(value / 60)}h ${Math.floor(value % 60)}m` : value > 0 && value < 1 ? '<1m' : `${Math.floor(value)}m`;
export const percent = (value) => Number.isFinite(value) ? `${value.toFixed(2)}%` : '—';
export const statusLabel = { operational: 'Operational', degraded: 'Degraded', down: 'Down', checking: 'Checking', unknown: 'Unknown', unconfigured: 'Not configured' };
