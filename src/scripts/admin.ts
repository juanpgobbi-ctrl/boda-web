// Admin page: list, create and edit invitations; copy links; print invitation cards with a QR code.
// Everything is rendered with DOM APIs and textContent (never innerHTML).
import { encode } from 'uqr';

type EventKey = 'welcome' | 'wedding' | 'lunch';
type Lang = 'en' | 'es' | 'ro' | 'de';
interface Person {
  id: number; name: string | null; isChild: boolean; age: number | null; isPlusOne: boolean; addedByGuest: boolean;
  attends: Record<EventKey, boolean | null>; menu: string | null; diet: string | null;
}
interface Household {
  id: number; name: string; lang: Lang; side: string | null; group: string | null; intro: string | null; notes: string | null;
  plusOne: boolean; events: Record<EventKey, boolean>; link: string; code: string; qrLink: string;
  people: Person[];
  reply: null | { updatedAt: string; changes: number; arrival: string | null; departure: string | null; staying: string | null;
    needHelp: boolean; shuttle: boolean; contact: string | null; song: string | null; message: string | null };
}
interface CardText { for: string; scan: string; code: string; orOpen: string; city: string; date: string; ticket: string }

const EVENTS: [EventKey, string, string][] = [['welcome', 'Fri', 'Friday welcome'], ['wedding', 'Sat', 'Wedding'], ['lunch', 'Sun', 'Sunday lunch']];
const ERRORS: Record<string, string> = {
  name: 'Write the name the guests see.', lang: 'Choose a language.', events: 'Tick at least one event.',
  people: 'Add at least one person.', personName: 'Every person needs a name.', duplicate: 'Two people with the same name.',
  auth: 'Your admin session ended. Reload the page.', origin: 'Blocked request. Reload the page.',
};

const root = document.getElementById('admin');
if (root) init(root);

function init(root: HTMLElement) {
  const cards = JSON.parse(root.dataset.card ?? '{}') as Record<Lang, CardText>;
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const editor = $<HTMLDialogElement>('editor');
  const form = $<HTMLFormElement>('editor-form');
  const cardDialog = $<HTMLDialogElement>('card-dialog');
  let households: Household[] = [];
  let editing: Household | null = null;
  let cardFor: Household | null = null;

  const say = (msg: string) => { $('status').textContent = msg; setTimeout(() => { if ($('status').textContent === msg) $('status').textContent = ''; }, 4000); };

  async function load() {
    const res = await fetch('/api/admin/households', { credentials: 'same-origin' }).catch(() => null);
    if (!res?.ok) { say(res?.status === 401 ? ERRORS.auth : 'Could not load the list.'); return; }
    households = ((await res.json()) as { households: Household[] }).households;
    renderSummary();
    renderRows();
  }

  function renderSummary() {
    const everyone = households.flatMap((h) => h.people);
    const stats: [string, number | string][] = [
      ['Invitations', households.length],
      ['Replied', `${households.filter((h) => h.reply).length} / ${households.length}`],
      ['Invited people', everyone.filter((p) => !p.addedByGuest).length],
      ['Added +1', everyone.filter((p) => p.isPlusOne && p.addedByGuest).length],
      ['Children', everyone.filter((p) => p.isChild).length],
      ['Wedding: yes', everyone.filter((p) => p.attends.wedding === true).length],
      ['Wedding: no', everyone.filter((p) => p.attends.wedding === false).length],
    ];
    $('summary').replaceChildren(...stats.map(([k, v]) => el('div', {}, [el('dt', {}, k), el('dd', {}, String(v))])));
  }

  function renderRows() {
    const q = ($<HTMLInputElement>('search').value || '').trim().toLowerCase();
    const shown = households.filter((h) => !q || h.name.toLowerCase().includes(q) || h.people.some((p) => (p.name ?? '').toLowerCase().includes(q)));
    $('rows').replaceChildren(...shown.map(row));
    $('empty').hidden = households.length > 0;
  }

  function row(h: Household) {
    const names = h.people.map((p) => `${p.name ?? '?'}${p.isChild ? ' (child)' : ''}${p.addedByGuest ? ' ✚' : ''}`).join(', ');
    const yes = h.people.filter((p) => p.attends.wedding === true).length;
    const no = h.people.filter((p) => p.attends.wedding === false).length;
    const reply = h.reply
      ? el('span', { class: 'replied' }, `${yes} yes · ${no} no · ${h.reply.updatedAt.slice(0, 10).split('-').reverse().join('.')}`)
      : el('span', { class: 'pending' }, 'No reply yet');
    const copy = button('Copy link', async () => { await copyText(h.link); say(`Link for ${h.name} copied.`); });
    const card = button('Card + QR', () => openCard(h));
    const edit = button('Edit', () => openEditor(h));
    return el('tr', {}, [
      el('td', { class: 'who' }, [el('strong', {}, h.name), el('span', {}, names)]),
      el('td', { class: 'tag' }, h.lang.toUpperCase()),
      el('td', {}, EVENTS.filter(([k]) => h.events[k]).map(([, short]) => short).join(' · ') + (h.plusOne ? ' · +1' : '')),
      el('td', {}, [reply]),
      el('td', {}, [el('div', { class: 'acts' }, [copy, card, edit])]),
    ]);
  }

  // ---------- editor ----------
  function openEditor(h: Household | null) {
    editing = h;
    form.reset();
    $('editor-error').hidden = true;
    $('editor-title').textContent = h ? h.name : 'New invitation';
    const f = form.elements as unknown as Record<string, HTMLInputElement>;
    f.name.value = h?.name ?? '';
    f.lang.value = h?.lang ?? 'es';
    f.side.value = h?.side ?? '';
    f.group.value = h?.group ?? '';
    f.intro.value = h?.intro ?? '';
    f.notes.value = h?.notes ?? '';
    f.plusOne.checked = h?.plusOne ?? false;
    for (const [k] of EVENTS) f[k].checked = h ? h.events[k] : true;
    $('people-editor').replaceChildren(...(h?.people.length ? h.people : [null, null]).map((p) => personRow(p)));
    $('new-link').hidden = !h;
    $('delete').hidden = !h;
    renderReply(h);
    editor.showModal();
    f.name.focus();
  }

  function personRow(p: Person | null) {
    const name = el('input', { 'aria-label': 'Name', maxlength: '80', placeholder: 'Name' }) as HTMLInputElement;
    name.value = p?.name ?? '';
    const child = el('input', { type: 'checkbox' }) as HTMLInputElement;
    child.checked = p?.isChild ?? false;
    const wrap = el('div', { class: 'person-row', ...(p ? { 'data-id': String(p.id) } : {}) }, [
      name, el('label', { class: 'check' }, [child, ' child']),
      button('Remove', () => { wrap.remove(); ($('add-person') as HTMLButtonElement).focus(); }),
    ]);
    if (p?.addedByGuest) wrap.append(el('span', { class: 'by-guest' }, p.isPlusOne ? 'Added by them as partner' : 'Added by them'));
    return wrap;
  }

  function renderReply(h: Household | null) {
    const box = $('reply-view');
    box.hidden = !h?.reply;
    if (!h?.reply) return;
    const r = h.reply;
    const rows: [string, string][] = [];
    for (const p of h.people) {
      const ev = EVENTS.filter(([k]) => p.attends[k] !== null).map(([k, short]) => `${short} ${p.attends[k] ? 'yes' : 'no'}`).join(', ') || 'no answer';
      rows.push([p.name ?? '?', `${ev}${p.menu ? ` · ${p.menu}` : ''}${p.diet ? ` · ${p.diet}` : ''}${p.age !== null ? ` · ${p.age} y` : ''}`]);
    }
    const dmy = (d: string | null) => (d ? d.split('-').reverse().join('.') : '—');
    rows.push(['Travel', `${dmy(r.arrival)} → ${dmy(r.departure)}${r.staying ? ` · ${r.staying}` : ''}${r.shuttle ? ' · shuttle' : ''}${r.needHelp ? ' · wants help with a place' : ''}`]);
    if (r.contact) rows.push(['Contact', r.contact]);
    if (r.song) rows.push(['Song', r.song]);
    if (r.message) rows.push(['Message', r.message]);
    rows.push(['Last change', `${r.updatedAt} (${r.changes}×)`]);
    $('reply-body').replaceChildren(el('dl', {}, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])));
  }

  function collect() {
    const f = form.elements as unknown as Record<string, HTMLInputElement>;
    const people = [...$('people-editor').querySelectorAll<HTMLElement>('.person-row')]
      .map((r) => ({
        id: r.dataset.id ? Number(r.dataset.id) : null,
        name: r.querySelector<HTMLInputElement>('input:not([type])')!.value,
        isChild: r.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked,
      }))
      .filter((p) => p.id !== null || p.name.trim());
    return {
      name: f.name.value, lang: f.lang.value, side: f.side.value || null, group: f.group.value, intro: f.intro.value, notes: f.notes.value,
      plusOne: f.plusOne.checked, events: Object.fromEntries(EVENTS.map(([k]) => [k, f[k].checked])), people,
    };
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const save = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    save.disabled = true;
    const res = await send(editing ? `/api/admin/households/${editing.id}` : '/api/admin/households', editing ? 'PUT' : 'POST', collect());
    save.disabled = false;
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      $('editor-error').textContent = ERRORS[body.error] ?? 'Could not save. Try again.';
      $('editor-error').hidden = false;
      return;
    }
    const wasNew = !editing;
    editor.close();
    await load();
    say(wasNew ? 'Invitation created: its link and code are ready.' : 'Saved.');
  });

  $('add-person').addEventListener('click', () => {
    const r = personRow(null);
    $('people-editor').append(r);
    r.querySelector('input')?.focus();
  });
  $('cancel').addEventListener('click', () => editor.close());

  $('new-link').addEventListener('click', async () => {
    if (!editing || !confirm(`New link and code for “${editing.name}”?\n\nThe old link, QR and code stop working. Only do this if they were shared by mistake or the card is reprinted.`)) return;
    const res = await send(`/api/admin/new-link/${editing.id}`, 'POST');
    if (!res.ok) return say('Could not change the link.');
    editor.close();
    await load();
    say('New link and code ready. Print a new card.');
  });

  $('delete').addEventListener('click', async () => {
    if (!editing || !confirm(`Delete “${editing.name}” with its people and reply?\n\nThis cannot be undone.`)) return;
    const res = await send(`/api/admin/households/${editing.id}`, 'DELETE');
    if (!res.ok) return say('Could not delete.');
    editor.close();
    await load();
    say('Deleted.');
  });

  // ---------- printable card ----------
  function openCard(h: Household) {
    cardFor = h;
    const t = cards[h.lang] ?? cards.en;
    const qr = qrSvg(h.qrLink);
    const shortLink = h.link.replace(/^https?:\/\//, '');
    $('card-holder').replaceChildren(el('article', { class: 'card', lang: h.lang }, [
      el('div', { class: 'card-stub' }, [
        el('p', { class: 'names' }, ['Juan ', el('span', {}, '&'), ' Andreea']),
        el('p', { class: 'route' }, 'BER · EZE · OTP → TSR'),
        el('p', { class: 'when' }, `${t.city} · ${t.date}`),
      ]),
      el('div', { class: 'card-body' }, [
        el('p', { class: 'card-for' }, [t.for, el('strong', {}, h.name)]),
        el('p', { class: 'card-scan' }, t.scan),
        el('div', { class: 'card-qr', role: 'img', 'aria-label': 'QR code' }, [qr]),
        el('p', { class: 'card-code' }, [t.code, el('b', {}, h.code), el('span', { class: 'card-link' }, `${t.orOpen} ${shortLink}`)]),
      ]),
    ]));
    cardDialog.showModal();
  }
  $('print').addEventListener('click', () => window.print());
  $('close-card').addEventListener('click', () => cardDialog.close());
  $('copy-qr-link').addEventListener('click', async () => {
    if (!cardFor) return;
    await copyText(cardFor.qrLink);
    say(`Link with code for ${cardFor.name} copied (opens everything, no code to type).`);
  });

  $('new').addEventListener('click', () => openEditor(null));
  $('search').addEventListener('input', renderRows);
  load();
}

/** QR code as an SVG built with DOM APIs: one path, dark ink on transparent, 2-module quiet zone. */
function qrSvg(text: string): SVGSVGElement {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  let d = '';
  data.forEach((rowBits, y) => rowBits.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

function send(url: string, method: string, body?: unknown) {
  return fetch(url, {
    method, credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => new Response(null, { status: 503 }));
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); } catch { prompt('Copy this:', text); }
}

function button(label: string, onClick: () => void) {
  const b = el('button', { class: 'btn', type: 'button' }, label) as HTMLButtonElement;
  b.addEventListener('click', onClick);
  return b;
}

function el(tag: string, attrs: Record<string, string> = {}, children?: string | (Node | string)[]) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (typeof children === 'string') node.textContent = children;
  else if (children) node.append(...children);
  return node;
}
