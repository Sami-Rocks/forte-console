const currencyFormat = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
const numberFormat = new Intl.NumberFormat('en-GH');
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });

export const money = (value) => currencyFormat.format(value);
export const number = (value) => numberFormat.format(value);
export const dateLabel = (value) => dayFormat.format(new Date(value));
export const duration = (value) => value >= 60 ? `${Math.floor(value / 60)}h ${value % 60}m` : `${value}m`;
export const statusLabel = { operational: 'Operational', degraded: 'Degraded', down: 'Down' };
