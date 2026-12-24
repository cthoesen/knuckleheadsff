/** Helpers for the pages that copy into Excel and show when data was pulled. */

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older Safari, or clipboard permission denied.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Excel splits pasted text on tabs; strip any that would shift a cell. */
export function toTsv(headers: string[], rows: (string | number)[][]) {
  const clean = (v: string | number) => String(v).replace(/[\t\r\n]+/g, ' ');
  return [headers, ...rows].map((cols) => cols.map(clean).join('\t')).join('\n');
}

export function formatFetched(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? '—'
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
