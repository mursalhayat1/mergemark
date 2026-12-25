import { useEffect, useState } from 'react';

const LONG = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatDate = (iso: string) => LONG.format(new Date(iso));
export const formatShortDate = (iso: string) => SHORT.format(new Date(iso));
export const formatDateTime = (iso: string) => `${SHORT.format(new Date(iso))}, ${TIME.format(new Date(iso))} UTC`;
export const formatMonthKey = (key: string) => MONTH.format(new Date(`${key}-01T00:00:00Z`));
export const num = (n: number) => n.toLocaleString('en-US');
export const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} \u00b7 Mergemark` : 'Mergemark \u2014 signed certificates for open-source contributions';
  }, [title]);
}

/** Seconds left until `until` (epoch ms), ticking once a second. */
export function useCountdown(until: number | null): number {
  const [left, setLeft] = useState(() => (until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0));
  useEffect(() => {
    if (!until) {
      setLeft(0);
      return;
    }
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [until]);
  return left;
}

export function siteOrigin(): string {
  return window.location.origin;
}
