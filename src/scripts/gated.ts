// Fills [data-gated] blocks for signed-in guests. Text only, no innerHTML.
interface Private {
  signedIn?: boolean;
  gift: { holder: string | null; iban: string; bic: string | null } | null;
  events: Record<string, { place?: string; address?: string; time?: string; map?: string; directions?: Record<string, string> }> | null;
}

const blocks = document.querySelectorAll<HTMLElement>('[data-gated]');
if (blocks.length) load();

async function load() {
  const res = await fetch('/api/private', { credentials: 'same-origin' }).catch(() => null);
  if (!res?.ok) return;
  const data = await res.json().catch(() => null) as Private | null;
  if (!data || data.signedIn === false) return;
  for (const block of blocks) {
    const body = block.querySelector<HTMLElement>('.gated-body');
    if (!body) continue;
    const rows = block.dataset.gated === 'gift' ? giftRows(data, block) : eventRows(data, block);
    if (!rows.length) {
      // Already in the invitation: avoid sending guests back to the same QR.
      block.querySelector('a.btn')?.remove();
      const note = block.querySelector<HTMLElement>('.gated-note');
      if (note && block.dataset.gated !== 'wedding') note.textContent = block.dataset.pending!;
      continue;
    }
    const dl = document.createElement('dl');
    for (const [k, v] of rows) {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    }
    body.replaceChildren(dl);
    const map = data.events?.wedding?.map;
    if (block.dataset.gated === 'wedding' && map && /^https:\/\//i.test(map)) {
      const link = document.createElement('a');
      link.href = map;
      link.textContent = block.dataset.map!;
      link.rel = 'noreferrer';
      body.append(link);
    }
    body.hidden = false;
    block.classList.add('is-open');
    block.querySelector('.gated-note')?.remove();
    block.querySelector('a.btn')?.remove();
  }
}

function giftRows(data: Private, block: HTMLElement): [string, string][] {
  if (!data.gift) return [];
  const labels = JSON.parse(block.dataset.labels ?? '{}');
  const rows: [string, string][] = [];
  if (data.gift.holder) rows.push([labels.holder, data.gift.holder]);
  rows.push(['IBAN', data.gift.iban]);
  if (data.gift.bic) rows.push(['BIC', data.gift.bic]);
  return rows;
}

function eventRows(data: Private, block: HTMLElement): [string, string][] {
  if (!data.events) return [];
  if (block.dataset.gated === 'wedding') {
    const event = data.events.wedding;
    if (!event?.address) return [];
    return [[event.place ?? '', [event.address, event.directions?.[block.dataset.lang!]].filter(Boolean).join(' · ')]];
  }
  return Object.values(data.events).map((e) => [e.place ?? '', [e.time, e.address].filter(Boolean).join(' · ')]);
}
