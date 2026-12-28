// Admin page: list, create and edit invitations; copy links; print invitation cards with a QR code.
// Everything is rendered with DOM APIs and textContent (never innerHTML).
import { cardFileName, renderCard, toPng } from './card-image';
import { guestFileName, guestWorkbook } from './guest-xlsx';

type EventKey = 'welcome' | 'wedding' | 'lunch';
type Part = EventKey | 'trip';
type Lang = 'en' | 'es' | 'ro' | 'de';
interface Person {
  id: number; name: string | null; isChild: boolean; age: number | null; isPlusOne: boolean; addedByGuest: boolean;
  attends: Record<EventKey, boolean | null>; menu: string | null; diet: string | null;
}
interface Household {
  id: number; name: string; lang: Lang; side: string | null; group: string | null; intro: string | null; notes: string | null;
  plusOne: boolean; events: Record<EventKey, boolean>; link: string;
  parts: { part: Part; sentAt: string; mailed: boolean }[];
  people: Person[];
  reply: null | { updatedAt: string; changes: number; arrival: string | null; departure: string | null; staying: string | null;
    needHelp: boolean; shuttle: boolean; contact: string | null; song: string | null; message: string | null };
}
interface CardText { for: string; site: string; reply: string; city: string; date: string }

const EVENTS: [EventKey, string, string][] = [['welcome', 'Fri', 'Friday welcome'], ['wedding', 'Sat', 'Wedding'], ['lunch', 'Sun', 'Sunday lunch']];
const PARTS: [Part, string][] = [['wedding', 'Wedding'], ['welcome', 'Friday'], ['lunch', 'Sunday'], ['trip', 'Trip']];
const MENU: Record<string, string> = { standard: 'Standard', vegetarian: 'Vegetarian', vegan: 'Vegan', kids: 'Kids' };
const ERRORS: Record<string, string> = {
  name: 'Write the name the guests see.', lang: 'Choose a language.', events: 'Tick at least one event.',
  people: 'Add at least one person.', kind: 'Write the name of the person, or of both people for a couple.',
  plusOneCouple: 'A +1 is only for invitations for one person.', personName: 'Every person needs a name.', duplicate: 'Two people with the same name.',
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
  let origin = '';
  let mailOn = false;
  let editing: Household | null = null;
  let cardFor: Household | null = null;

  const say = (msg: string) => { $('status').textContent = msg; setTimeout(() => { if ($('status').textContent === msg) $('status').textContent = ''; }, 4000); };

  async function load() {
    const res = await fetch('/api/admin/households', { credentials: 'same-origin' }).catch(() => null);
    if (!res?.ok) { say(res?.status === 401 ? ERRORS.auth : 'Could not load the list.'); return; }
    const data = (await res.json()) as { households: Household[]; origin: string; originConfigured: boolean; mailConfigured: boolean };
    origin = data.origin;
    mailOn = data.mailConfigured;
    households = data.households;
    const warn = $('origin-warning');
    warn.hidden = data.originConfigured && data.mailConfigured;
    warn.textContent = [
      data.originConfigured ? '' : `Links and QR codes point to ${data.origin}. Set PUBLIC_ORIGIN to the final domain before printing or sending any invitation.`,
      data.mailConfigured ? '' : 'Email is not set up yet: replies are saved, but no email is sent.',
    ].filter(Boolean).join(' ');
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
      ...Object.entries(MENU).map(([k, label]): [string, number] => [`Menu ${label.toLowerCase()}`, everyone.filter((p) => p.attends.wedding === true && p.menu === k).length]),
    ];
    $('summary').replaceChildren(...stats.map(([k, v]) => el('div', {}, [el('dt', {}, k), el('dd', {}, String(v))])));
  }

  function renderRows() {
    const q = ($<HTMLInputElement>('search').value || '').trim().toLowerCase();
    const shown = households.filter((h) => !q || h.name.toLowerCase().includes(q) || h.people.some((p) => (p.name ?? '').toLowerCase().includes(q)));
    $('rows').replaceChildren(...shown.map(row));
    $('empty').hidden = households.length > 0;
  }

  function personStatus(p: Person) {
    const who = `${p.name ?? '?'}${p.isChild ? ' (child)' : ''}${p.addedByGuest ? ' ✚' : ''}`;
    const w = p.attends.wedding;
    const state = w === true ? `yes · ${MENU[p.menu ?? ''] ?? '—'}${p.diet ? ` · ${p.diet}` : ''}` : w === false ? 'no' : 'no answer';
    return el('li', { class: w === true ? 'yes' : w === false ? 'no' : 'open' }, [el('span', { class: 'p-name' }, who), el('span', { class: 'p-state' }, state)]);
  }

  function row(h: Household) {
    const sent = PARTS.filter(([k]) => h.parts.some((p) => p.part === k)).map(([, label]) => label);
    const waiting = PARTS.filter(([k]) => (k === 'trip' || h.events[k]) && !h.parts.some((p) => p.part === k)).map(([, label]) => label);
    const when = [sent.length ? `Sent: ${sent.join(', ')}.` : '', waiting.length ? `Waiting: ${waiting.join(', ')}.` : ''].filter(Boolean).join(' ');
    const copy = button('Copy link', async () => { await copyText(h.link); say(`Confirmation link for ${h.name} copied.`); });
    const card = button('Card', () => openCard(h));
    const edit = button('Edit', () => openEditor(h));
    return el('tr', {}, [
      el('td', { class: 'who' }, [el('strong', {}, h.name), el('span', {}, `${h.lang.toUpperCase()} · ${EVENTS.filter(([k]) => h.events[k]).map(([, short]) => short).join(' · ')}${h.plusOne ? ' · +1' : ''}`)]),
      el('td', {}, [el('ul', { class: 'people-status' }, h.people.map(personStatus)), el('span', { class: waiting.length ? 'pending' : 'replied' }, when)]),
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
    const adults = h ? h.people.filter((p) => !p.isChild && !p.addedByGuest) : [];
    const kids = h ? h.people.filter((p) => p.isChild && !p.addedByGuest) : [];
    guestAdded = h ? h.people.filter((p) => p.addedByGuest) : [];
    $('adults-editor').replaceChildren(...(adults.length ? adults : [null]).map((p, i) => personRow(p, false, i)));
    $('children-editor').replaceChildren(...kids.map((p) => personRow(p, true)));
    $('guest-added').hidden = guestAdded.length === 0;
    $('guest-added-list').replaceChildren(...guestAdded.map((p) => el('li', {}, `${p.name ?? '?'} · ${p.isPlusOne ? 'partner (+1)' : p.isChild ? `child${p.age !== null ? `, ${p.age} y` : ''}` : 'guest'}`)));
    setKind(adults.length >= 2 ? 'couple' : 'single');
    $('new-link').hidden = !h;
    $('delete').hidden = !h;
    renderReply(h);
    editor.showModal();
    f.name.focus();
  }

  let guestAdded: Person[] = [];

  function personRow(p: Person | null, isChild: boolean, index = 0) {
    const name = el('input', { maxlength: '80', placeholder: isChild ? 'Child’s name' : index ? 'Second person' : 'Name',
      'aria-label': isChild ? 'Child’s name' : index ? 'Second person' : 'Name' }) as HTMLInputElement;
    name.value = p?.name ?? '';
    const wrap = el('div', { class: 'person-row', 'data-child': isChild ? '1' : '0', ...(p ? { 'data-id': String(p.id) } : {}) }, [name]);
    if (isChild) wrap.append(button('Remove', () => { wrap.remove(); ($('add-child') as HTMLButtonElement).focus(); }));
    return wrap;
  }

  function setKind(kind: 'single' | 'couple') {
    const f = form.elements as unknown as Record<string, HTMLInputElement & RadioNodeList>;
    f.kind.value = kind;
    const rows = $('adults-editor').querySelectorAll('.person-row');
    if (kind === 'couple' && rows.length < 2) $('adults-editor').append(personRow(null, false, 1));
    if (kind === 'single') [...rows].slice(1).forEach((r) => r.remove());
    $('plus-one-box').hidden = kind === 'couple';
    if (kind === 'couple') f.plusOne.checked = false;
    $('couple-hint').hidden = kind === 'single';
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
    const reopen = PARTS.filter(([k]) => h.parts.some((p) => p.part === k)).map(([k, label]) => button(`Reopen ${label}`, async () => {
      if (!confirm(`Let “${h.name}” send “${label}” again?\n\nTheir answers stay filled in. They use the same QR code or link.`)) return;
      const res = await send(`/api/admin/reopen/${h.id}`, 'POST', { part: k });
      if (!res.ok) return say('Could not reopen it.');
      editor.close();
      await load();
      say(`${label} is open again for ${h.name}.`);
    }));
    const unsent = mailOn ? PARTS.filter(([k]) => h.parts.some((p) => p.part === k && !p.mailed)).map(([, label]) => label) : [];
    if (unsent.length) rows.push(['Email', `not sent for ${unsent.join(', ')}`]);
    $('reply-body').replaceChildren(el('dl', {}, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])), el('div', { class: 'reopen' }, reopen));
  }

  function collect() {
    const f = form.elements as unknown as Record<string, HTMLInputElement>;
    const fromRows = (box: string) => [...$(box).querySelectorAll<HTMLElement>('.person-row')]
      .map((r) => ({ id: r.dataset.id ? Number(r.dataset.id) : null, name: r.querySelector('input')!.value, isChild: r.dataset.child === '1' }))
      .filter((p) => p.id !== null || p.name.trim());
    // People the guests added themselves are sent back unchanged, so saving never removes them.
    const people = [...fromRows('adults-editor'), ...fromRows('children-editor'),
      ...guestAdded.map((p) => ({ id: p.id, name: p.name ?? '', isChild: p.isChild }))];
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
    const created = editing ? null : ((await res.json()) as { id: number }).id;
    editor.close();
    await load();
    const fresh = created === null ? null : households.find((h) => h.id === created);
    if (fresh) openCard(fresh);
    say(fresh ? 'Invitation created: link and card are ready to send.' : 'Saved.');
  });

  form.addEventListener('change', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.name === 'kind') setKind(t.value as 'single' | 'couple');
  });
  $('add-child').addEventListener('click', () => {
    const r = personRow(null, true);
    $('children-editor').append(r);
    r.querySelector('input')?.focus();
  });
  $('cancel').addEventListener('click', () => editor.close());

  $('new-link').addEventListener('click', async () => {
    if (!editing || !confirm(`New link for “${editing.name}”?\n\nThe old link and QR stop working. Only do this if they were shared by mistake or the card is reprinted.`)) return;
    const res = await send(`/api/admin/new-link/${editing.id}`, 'POST');
    if (!res.ok) return say('Could not change the link.');
    editor.close();
    await load();
    say('New link ready. Print a new card.');
  });

  $('delete').addEventListener('click', async () => {
    if (!editing || !confirm(`Delete “${editing.name}” with its people and reply?\n\nThis cannot be undone.`)) return;
    const res = await send(`/api/admin/households/${editing.id}`, 'DELETE');
    if (!res.ok) return say('Could not delete.');
    editor.close();
    await load();
    say('Deleted.');
  });

  // ---------- card: link, code and image to send ----------
  let cardBlob: Blob | null = null;
  let cardUrl = '';
  async function openCard(h: Household) {
    cardFor = h;
    cardBlob = null;
    $('card-title').textContent = h.name;
    $<HTMLInputElement>('card-link').value = h.link;
    $<HTMLInputElement>('card-site').value = `${origin}/`;
    $<HTMLImageElement>('card-image').removeAttribute('src');
    cardDialog.showModal();
    const t = cards[h.lang] ?? cards.en;
    const canvas = await renderCard({ name: h.name, siteLink: `${origin}/`, replyLink: h.link, text: t });
    if (cardFor !== h) return;
    cardBlob = await toPng(canvas);
    cardUrl = canvas.toDataURL('image/png'); // data: URL: the page CSP allows data: images, not blob:
    $<HTMLImageElement>('card-image').src = cardUrl;
    $<HTMLImageElement>('card-image').alt = `Invitation card for ${h.name} with two QR codes`;
  }
  const cardFile = () => (cardBlob && cardFor ? new File([cardBlob], cardFileName(cardFor.name), { type: 'image/png' }) : null);
  function download() {
    const f = cardFile();
    if (!f) return;
    const a = el('a', { href: cardUrl, download: f.name }) as HTMLAnchorElement;
    a.click();
    say(`Saved ${f.name}.`);
  }
  $('card-download').addEventListener('click', download);
  $('card-share').addEventListener('click', async () => {
    const f = cardFile();
    if (!f || !cardFor) return;
    const data = { files: [f], text: cardFor.link };
    if (navigator.canShare?.(data)) {
      try { await navigator.share(data); } catch { /* closed the share sheet */ }
    } else {
      download();
      await copyText(cardFor.link);
      say('This browser cannot share files: the image was saved and the link copied. Attach both in WhatsApp.');
    }
  });
  $('card-copy-link').addEventListener('click', async () => { if (cardFor) { await copyText(cardFor.link); say('Confirmation link copied.'); } });
  $('card-copy-site').addEventListener('click', async () => { await copyText(`${origin}/`); say('Website link copied.'); });
  // Print from a plain element outside the modal dialog (the dialog's top layer does not print reliably).
  $('print').addEventListener('click', () => {
    if (!cardUrl) return;
    $('print-root').replaceChildren(el('img', { src: cardUrl, alt: '' }));
    window.print();
  });
  window.addEventListener('afterprint', () => $('print-root').replaceChildren());
  $('close-card').addEventListener('click', () => cardDialog.close());

  $('excel').addEventListener('click', () => {
    const file = new Blob([guestWorkbook(households)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(file);
    (el('a', { href: url, download: guestFileName() }) as HTMLAnchorElement).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    say('Excel downloaded: filter or sort any column; the Summary sheet counts menus, children and replies.');
  });
  $('new').addEventListener('click', () => openEditor(null));
  $('search').addEventListener('input', renderRows);
  load();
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
