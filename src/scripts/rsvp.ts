// RSVP client. All guest data is rendered with textContent / DOM APIs (never innerHTML).
// The server re-validates everything; this file only builds the form and collects it.
import { normalizeCode } from '../../functions/_lib/codes';

type EventKey = 'welcome' | 'wedding' | 'lunch';
type Phase = 'open' | 'extras' | 'closed';
interface Person {
  id: number; name: string | null; isChild: boolean; age: number | null; isPlusOne: boolean; addedByGuest: boolean;
  attends: Partial<Record<EventKey, boolean>>; menu: string | null; diet: string | null;
}
interface Invitation {
  signedIn: boolean;
  household: {
    name: string; events: EventKey[]; phase: Phase; deadlines: { rsvp: string; extras: string };
    plusOneAllowed: boolean; childrenAllowed: boolean;
  };
  people: Person[];
  reply: Record<string, string | boolean | null> | null;
}
type Kind = 'plusOne' | 'child';

const EXTRA_EVENTS: EventKey[] = ['welcome', 'lunch'];
const EXTRA_FIELDS = ['arrival', 'departure', 'staying', 'needHelp', 'shuttle', 'contact', 'song', 'message', 'consent'];
const blank = (isChild: boolean): Omit<Person, 'id'> => ({
  name: null, isChild, age: null, isPlusOne: !isChild, addedByGuest: true, attends: {}, menu: null, diet: null,
});
const dmy = (iso: string) => iso.split('-').reverse().join('.');

const root = document.getElementById('rsvp');
if (root) init(root);

function init(root: HTMLElement) {
  const s = JSON.parse(root.dataset.strings ?? '{}');
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const codeForm = $<HTMLFormElement>('code-form');
  const replyForm = $<HTMLFormElement>('reply-form');
  const codeInput = $<HTMLInputElement>('code');
  const codeError = $('code-error');
  const show = (node: HTMLElement, msg: string) => { node.textContent = msg; node.hidden = false; };

  let events: EventKey[] = [];
  let phase: Phase = 'open';
  let newCount = 0;
  const removed = new Set<number>();

  // ?c=CODE links: fill the code, then strip it from the address bar and history.
  const fromUrl = new URLSearchParams(location.search).get('c');
  if (fromUrl) {
    codeInput.value = fromUrl;
    history.replaceState(null, '', location.pathname);
  }

  codeForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    codeError.hidden = true;
    const code = normalizeCode(codeInput.value);
    if (!code) { codeInput.setAttribute('aria-invalid', 'true'); return show(codeError, s.errInvalid); }
    const token = codeForm.querySelector<HTMLInputElement>('[name="cf-turnstile-response"]')?.value ?? '';
    const res = await post('/api/session', { code, turnstile: token });
    if (res.status === 429) return show(codeError, s.errLimited);
    if (!res.ok) {
      codeInput.setAttribute('aria-invalid', 'true');
      (window as unknown as { turnstile?: { reset(): void } }).turnstile?.reset();
      return show(codeError, s.errInvalid);
    }
    codeInput.removeAttribute('aria-invalid');
    await loadInvitation();
  });

  $('sign-out').addEventListener('click', async () => {
    await post('/api/session/logout', {});
    location.reload();
  });

  replyForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('reply-error');
    const ok = $('reply-ok');
    err.hidden = true; ok.hidden = true;
    const submit = replyForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submit) submit.disabled = true; // no double submits
    const res = await post('/api/rsvp', collect());
    if (submit) submit.disabled = false;
    if (res.ok) { show(ok, s.saved); return loadInvitation(); }
    const body = await res.json().catch(() => ({}));
    const messages: Record<string, string> = {
      plusOne: s.errPlusOne, children: s.errChildren, name: s.errName, age: s.errAge, dates: s.errDates,
      duplicate: s.errDuplicate, consent: s.errConsent, locked: s.errLocked, closed: s.closed,
    };
    show(err, messages[body.error] ?? s.errNetwork);
  });

  $('add-child').addEventListener('click', () => {
    const fs = personFieldset(`n${newCount++}`, blank(true), 'child');
    $('children-list').append(fs);
    fs.querySelector<HTMLInputElement>('input')?.focus();
  });

  replyForm.addEventListener('change', (ev) => {
    const target = ev.target as HTMLInputElement;
    if (target.name !== 'partnerChoice') return;
    const box = $('partner-person');
    const current = box.querySelector<HTMLElement>('fieldset');
    if (target.value === 'alone' && current) {
      if (current.dataset.key?.startsWith('p')) removed.add(Number(current.dataset.key.slice(1)));
      current.remove();
    }
    if (target.value === 'with' && !current) box.append(personFieldset(`n${newCount++}`, blank(false), 'plusOne'));
  });

  async function loadInvitation() {
    const res = await fetch('/api/invitation', { credentials: 'same-origin' }).catch(() => null);
    if (!res?.ok) return;
    const inv = (await res.json()) as Invitation;
    if (!inv.signedIn) return; // keep the code form
    render(inv);
    codeForm.hidden = true;
    replyForm.hidden = false;
  }

  function render(inv: Invitation) {
    const h = inv.household;
    events = h.events;
    phase = h.phase;
    removed.clear();
    $('hello').textContent = `${s.hello}, ${h.name}`;
    $('invited').textContent = `${s.invitedTo}: ${h.events.map((e) => s.events[e]).join(' · ')}`;

    const invited = inv.people.filter((p) => !p.addedByGuest);
    const partner = inv.people.find((p) => p.addedByGuest && p.isPlusOne);
    const children = inv.people.filter((p) => p.addedByGuest && p.isChild);
    $('people').replaceChildren(...invited.map((p) => personFieldset(`p${p.id}`, p)));

    $('partner').hidden = !h.plusOneAllowed;
    $('partner-person').replaceChildren(...(partner ? [personFieldset(`p${partner.id}`, partner, 'plusOne')] : []));
    replyForm.querySelectorAll<HTMLInputElement>('[name="partnerChoice"]').forEach((r) => { r.checked = r.value === (partner ? 'with' : 'alone'); });

    $('children').hidden = !h.childrenAllowed;
    $('children-list').replaceChildren(...children.map((p) => personFieldset(`p${p.id}`, p, 'child')));

    if (inv.reply) fill(inv.reply);
    $('deadlines').textContent = phase === 'open'
      ? `${s.deadline} ${dmy(h.deadlines.rsvp)}. ${s.extrasLater} ${dmy(h.deadlines.extras)}.`
      : '';
    applyPhase(h.deadlines.extras);
  }

  /** Locks what can no longer change after each deadline. */
  function applyPhase(extrasDeadline: string) {
    const note = $('phase-note');
    note.hidden = phase === 'open';
    if (phase === 'extras') note.textContent = `${s.extrasOnly} ${dmy(extrasDeadline)}`;
    if (phase === 'closed') note.textContent = s.closed;
    replyForm.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, select, textarea, button').forEach((node) => {
      if (node.id === 'sign-out') return;
      const field = node.getAttribute('name')?.split('.').pop() ?? '';
      const stillOpen = phase === 'open'
        || (phase === 'extras' && (EXTRA_EVENTS.includes(field as EventKey) || EXTRA_FIELDS.includes(field) || node.type === 'submit'));
      node.disabled = !stillOpen;
    });
    replyForm.querySelectorAll<HTMLElement>('.remove, #add-child').forEach((b) => { b.hidden = phase !== 'open'; });
  }

  function personFieldset(key: string, p: Omit<Person, 'id'>, kind?: Kind) {
    const fs = el('fieldset', { class: 'person', 'data-key': key, ...(kind ? { 'data-kind': kind } : {}) });
    const legend = el('legend', {}, p.name ?? (kind === 'plusOne' ? s.partnerName : kind === 'child' ? s.addChild : ''));
    fs.append(legend);
    if (kind) {
      const name = el('input', { name: `${key}.name`, maxlength: '80', required: '', autocomplete: 'off' }) as HTMLInputElement;
      name.value = p.name ?? '';
      name.addEventListener('input', () => { legend.textContent = name.value || (kind === 'plusOne' ? s.partnerName : s.addChild); });
      fs.append(labelled(name, kind === 'plusOne' ? s.partnerName : s.childName));
    }
    if (kind === 'child') {
      const age = el('input', { name: `${key}.age`, type: 'number', min: '0', max: '17', step: '1', inputmode: 'numeric', required: '' }) as HTMLInputElement;
      age.value = p.age === null ? '' : String(p.age);
      fs.append(labelled(age, s.childAge));
    }
    for (const e of events) {
      const group = el('div', { role: 'radiogroup', class: 'attend', 'aria-label': `${s.attends}: ${s.events[e]}` });
      group.append(el('span', {}, s.events[e]));
      for (const [val, label] of [['yes', s.yes], ['no', s.no]] as const) {
        const input = el('input', { type: 'radio', name: `${key}.${e}`, value: val }) as HTMLInputElement;
        input.checked = p.attends[e] === (val === 'yes');
        group.append(labelled(input, label, 'check'));
      }
      fs.append(group);
    }
    const menu = el('select', { name: `${key}.menu` }) as HTMLSelectElement;
    for (const [val, label] of [['standard', s.menuStandard], ['vegetarian', s.menuVegetarian], ['vegan', s.menuVegan], ['kids', s.menuKids]]) {
      const option = el('option', { value: val }, label) as HTMLOptionElement;
      option.selected = (p.menu ?? (p.isChild ? 'kids' : 'standard')) === val;
      menu.append(option);
    }
    fs.append(labelled(menu, s.menu));
    const diet = el('input', { name: `${key}.diet`, maxlength: '200' }) as HTMLInputElement;
    diet.value = p.diet ?? '';
    fs.append(labelled(diet, s.diet));
    if (kind === 'child') {
      const remove = el('button', { type: 'button', class: 'btn remove' }, s.remove);
      remove.addEventListener('click', () => {
        if (key.startsWith('p')) removed.add(Number(key.slice(1)));
        fs.remove();
        $('add-child').focus(); // keep keyboard focus in the form
      });
      fs.append(remove);
    }
    return fs;
  }

  function collect() {
    const people: Record<string, Record<string, string>> = {};
    const added: Record<string, string>[] = [];
    for (const fs of replyForm.querySelectorAll<HTMLElement>('fieldset.person')) {
      const key = fs.dataset.key ?? '';
      const values: Record<string, string> = {};
      fs.querySelectorAll<HTMLInputElement>('[name]').forEach((node) => {
        if ((node.type === 'radio' || node.type === 'checkbox') && !node.checked) return;
        values[node.name.slice(key.length + 1)] = node.value;
      });
      if (key.startsWith('p')) people[key.slice(1)] = values;
      else added.push({ ...values, kind: fs.dataset.kind ?? '' });
    }
    const data = new FormData(replyForm);
    const reply: Record<string, string | boolean> = {};
    for (const [k, v] of data.entries()) if (!k.includes('.') && k !== 'partnerChoice') reply[k] = String(v);
    for (const box of ['needHelp', 'shuttle', 'consent']) reply[box] = data.has(box);
    return { people, added, removed: [...removed], reply };
  }

  function fill(reply: Record<string, string | boolean | null>) {
    for (const [k, v] of Object.entries(reply)) {
      const input = replyForm.elements.namedItem(k) as HTMLInputElement | null;
      if (!input || v == null) continue;
      if (input.type === 'checkbox') input.checked = Boolean(v);
      else input.value = String(v);
    }
  }

  loadInvitation(); // already signed in from a previous visit?
}

function post(url: string, body: unknown) {
  return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => new Response(null, { status: 503 }));
}

function el(tag: string, attrs: Record<string, string> = {}, text?: string) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function labelled(control: HTMLElement, text: string, cls?: string) {
  const label = el('label', cls ? { class: cls } : {});
  if (cls === 'check') label.append(control, document.createTextNode(` ${text}`));
  else label.append(document.createTextNode(text), control);
  return label;
}
