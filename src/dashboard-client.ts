import type { dashboard } from './store';

type Snapshot = Awaited<ReturnType<typeof dashboard>>;
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T;
const node = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  return n;
};
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const money = (n: number | null) => n === null ? '—' : n > 0 && n < .01 ? '<$0.01' : dollars.format(n);
const status = (text: string) => { el('status').textContent = text; };
const settings = el<HTMLFormElement>('settings');
const annotation = el<HTMLFormElement>('annotation');
const input = (name: string) => settings.elements.namedItem(name) as HTMLInputElement;
const boxes = [...settings.querySelectorAll<HTMLInputElement>('input[name=method]')];
const labels = { average7: 'Last 7 days', average30: 'Last 30 days', runRate: 'This month’s pace', linear: 'Linear trend' };

async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const r = await fetch('/api/' + path, {method, ...(data !== undefined && {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)})});
  const value = await r.json().catch(() => null) as (T & { error?: string }) | null;
  if (!r.ok || !value) throw new Error(value?.error || 'Could not reach the dashboard. Check your Access session and try again.');
  return value;
}

function card(title: string, value: string, text: string) {
  const c = node('article');
  for (const child of [node('h3', title), node('strong', value), node('p', text)]) c.appendChild(child);
  return c;
}
const coverage = (v: Snapshot['week']) => `${v.covered}/${v.days} days covered · ${v.requests.toLocaleString()} requests${v.unpriced ? ` · ${v.unpriced.toLocaleString()} missing a price` : ''}`;
function render(s: Snapshot, loadSettings = false) {
  el('coverage').textContent = s.through ? `Latest successful import: ${s.through.slice(0, 16).replace('T', ' ')} UTC. Coverage is limited to logs available to this dashboard.` : 'No logs imported yet. Use “Import recent logs” to get started. You can set a target or add notes now.';
  el('totals').replaceChildren(
    card('Today so far', money(s.today.cost), s.today.covered ? `${s.today.requests.toLocaleString()} requests · ${s.today.unpriced.toLocaleString()} missing a price · day in progress` : 'No snapshot for today yet'),
    card('Month to date', money(s.month.cost), coverage(s.month) + (s.today.covered ? ' · includes today so far' : '')),
    card('Last 7 complete days', money(s.week.cost), coverage(s.week)),
    card('Last 30 complete days', money(s.rollingMonth.cost), coverage(s.rollingMonth)),
    card('Monthly target', s.settings.monthlyTarget ? money(s.settings.monthlyTarget) : 'Not set', s.settings.monthlyTarget && s.month.cost !== null ? `${Math.round(100 * s.month.cost / s.settings.monthlyTarget)}% used based on reported spend` : 'Set a target below'),
    card('Funds pool', s.settings.poolAsOf ? money(s.settings.poolAmount) : 'Not set', s.settings.poolAsOf ? `Recorded balance as of ${s.settings.poolAsOf}` : 'Record a balance below'),
  );
  el('forecasts').replaceChildren(...(s.forecasts.length ? s.forecasts.map(f => card(labels[f.method], money(f.projectedMonthTotal), [f.confidence ? `${f.sampleDays} sample days · ${f.confidence} confidence` : '', f.reason].filter(Boolean).join(' · '))) : [node('p', 'No forecast methods enabled. Choose one below.')]));
  const makeTrend = (label: string, rows: Snapshot['trends']['week']) => {
    const group = node('section');
    group.appendChild(node('h3', label));
    const peak = Math.max(0, ...rows.map(r => r.cost ?? 0));
    const list = node('ul');
    for (const r of rows.slice().reverse()) {
      const li = node('li', `${r.date} · ${money(r.cost)} · ${coverage(r)}`);
      if (r.cost !== null && peak > 0) {
        const bar = node('meter'); bar.max = peak; bar.value = r.cost; bar.setAttribute('aria-hidden', 'true'); li.appendChild(bar);
      }
      list.appendChild(li);
    }
    group.appendChild(list); return group;
  };
  el('trends').replaceChildren(makeTrend('7-day windows', s.trends.week), makeTrend('30-day windows', s.trends.month));
  el('notes').replaceChildren(...(s.annotations.length ? s.annotations.map(a => {
    const item = node('li');
    for (const child of [node('strong', a.subject), node('p', a.note), node('small', [a.date, ...a.tags, a.followUp ? (a.done ? 'Done' : 'Follow up') : null].filter(Boolean).join(' · '))]) item.appendChild(child);
    if (a.followUp) {
      const b = node('button', a.done ? 'Reopen' : 'Mark done');
      b.onclick = () => action(b, async () => { await api(`annotations/${a.id}`, 'PATCH', {done: !a.done}); return 'Follow-up updated.'; });
      item.appendChild(b);
    }
    return item;
  }) : [node('li', 'No notes yet.')]));
  if (loadSettings) {
    input('target').value = String(s.settings.monthlyTarget);
    input('pool').value = String(s.settings.poolAmount);
    input('poolDate').value = s.settings.poolAsOf ?? '';
    for (const b of boxes) b.checked = s.settings.projectionMethods.some(m => m === b.value);
  }
  for (const f of [settings, annotation]) f.querySelector('fieldset')!.disabled = false;
}

async function action(button: HTMLButtonElement, fn: () => Promise<string>) {
  button.disabled = true;
  try { const message = await fn(); render(await api<Snapshot>('dashboard')); status(message); }
  catch (err) { status(err instanceof Error ? err.message : 'Something went wrong.'); }
  finally { button.disabled = false; }
}
const refresh = el<HTMLButtonElement>('refresh');
refresh.onclick = () => action(refresh, async () => {
  status('Importing recent logs…');
  const r = await api<{attempted: number; failures: number}>('refresh', 'POST', {});
  return r.failures ? `Imported ${r.attempted - r.failures} of ${r.attempted} requested days. Try again or check the Worker logs.` : 'Import finished. Older available logs are added in batches.';
});
settings.onsubmit = e => {
  e.preventDefault();
  void action(settings.querySelector('button')!, async () => {
    await api('settings', 'PUT', { monthlyTarget: input('target').valueAsNumber, poolAmount: input('pool').valueAsNumber, poolAsOf: input('poolDate').value || null, projectionMethods: boxes.filter(b => b.checked).map(b => b.value) });
    return 'Settings saved.';
  });
};
annotation.onsubmit = e => {
  e.preventDefault();
  void action(annotation.querySelector('button')!, async () => {
    const f = new FormData(annotation);
    await api('annotations', 'POST', { subject: f.get('subject'), date: f.get('date') || null, note: f.get('note'), tags: String(f.get('tags')).split(',').map(t => t.trim()).filter(Boolean), followUp: f.has('follow') });
    annotation.reset(); return 'Note added.';
  });
};
api<Snapshot>('dashboard').then(s => { render(s, true); status(''); }).catch(e => status(e.message));
