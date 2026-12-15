// RSVP client. All guest data is rendered with textContent / DOM APIs (never innerHTML).
import { normalizeCode } from '../../functions/_lib/codes';

type EventKey = 'welcome' | 'wedding' | 'lunch';
interface Person { id: number; name: string | null; isChild: boolean; isPlusOne: boolean; attends: Partial<Record<EventKey, boolean>>; menu: string | null; diet: string | null }
interface Invitation {
  household: { name: string; events: EventKey[]; locked: boolean };
  people: Person[];
  reply: Record<string, string | boolean | null> | null;
}

const root = document.getElementById('rsvp');
if (root) init(root);

function init(root: HTMLElement) {
  const s = JSON.parse(root.dataset.strings ?? '{}');
  const codeForm = document.getElementById('code-form') as HTMLFormElement;
  const replyForm = document.getElementById('reply-form') as HTMLFormElement;
  const codeInput = document.getElementById('code') as HTMLInputElement;
  const codeError = document.getElementById('code-error') as HTMLElement;

  const show = (el: HTMLElement, msg: string) => { el.textContent = msg; el.hidden = false; };

  // ?c=CODE links: exchange the code, then strip it from the URL and history.
  const fromUrl = new URLSearchParams(location.search).get('c');
  if (fromUrl) {
    codeInput.value = fromUrl;
    history.replaceState(null, '', location.pathname);
  }

  codeForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    codeError.hidden = true;
    const code = normalizeCode(codeInput.value);
    if (!code) { codeInput.setAttribute('aria-invalid', 'true'); show(codeError, s.errInvalid); return; }
    const token = (codeForm.querySelector('[name="cf-turnstile-response"]') as HTMLInputElement | null)?.value ?? '';
    const res = await post('/api/session', { code, turnstile: token });
    if (res.status === 429) return show(codeError, s.errLimited);
    if (!res.ok) { codeInput.setAttribute('aria-invalid', 'true'); (window as any).turnstile?.reset(); return show(codeError, s.errInvalid); }
    codeInput.removeAttribute('aria-invalid');
    await loadInvitation();
  });

  document.getElementById('sign-out')?.addEventListener('click', async () => {
    await post('/api/session/logout', {});
    location.reload();
  });

  replyForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = document.getElementById('reply-error') as HTMLElement;
    const ok = document.getElementById('reply-ok') as HTMLElement;
    err.hidden = true; ok.hidden = true;
    const res = await post('/api/rsvp', collect(replyForm));
    if (res.ok) { ok.hidden = false; ok.focus?.(); return; }
    const body = await res.json().catch(() => ({}));
    show(err, body.error === 'seats' ? s.errSeats : body.error === 'closed' ? s.closed : s.errNetwork);
  });

  async function loadInvitation() {
    const res = await fetch('/api/invitation', { credentials: 'same-origin' });
    if (!res.ok) return; // not signed in: keep the code form
    const inv = (await res.json()) as Invitation;
    if (!inv.household) return; // signed out
    renderInvitation(inv);
    codeForm.hidden = true;
    replyForm.hidden = false;
    (document.getElementById('hello') as HTMLElement).focus?.();
  }

  function renderInvitation(inv: Invitation) {
    (document.getElementById('hello') as HTMLElement).textContent = `${s.hello}, ${inv.household.name}`;
    (document.getElementById('invited') as HTMLElement).textContent =
      `${s.invitedTo}: ${inv.household.events.map((e) => s.events[e]).join(' · ')}`;
    const box = document.getElementById('people') as HTMLElement;
    box.replaceChildren(...inv.people.map((p) => personFieldset(p, inv.household.events)));
    if (inv.reply) fill(replyForm, inv.reply);
    if (inv.household.locked) {
      replyForm.querySelectorAll('input, textarea, button[type="submit"]').forEach((el) => ((el as HTMLInputElement).disabled = true));
      show(document.getElementById('reply-error') as HTMLElement, s.closed);
    }
  }

  function personFieldset(p: Person, events: EventKey[]) {
    const fs = el('fieldset', { 'data-person': String(p.id) });
    const legend = el('legend');
    if (p.isPlusOne && !p.name) {
      legend.textContent = s.guestOf;
      fs.append(legend, labelled(el('input', { name: `p${p.id}.name`, maxlength: '80', required: '' }), s.guestOf));
    } else {
      legend.textContent = p.name ?? '';
      fs.append(legend);
    }
    for (const e of events) {
      const group = el('div', { role: 'radiogroup', class: 'attend', 'aria-label': `${s.attends}: ${s.events[e]}` });
      group.append(el('span', {}, `${s.events[e]}`));
      for (const [val, label] of [['yes', s.yes], ['no', s.no]] as const) {
        const input = el('input', { type: 'radio', name: `p${p.id}.${e}`, value: val }) as HTMLInputElement;
        if (p.attends[e] === (val === 'yes')) input.checked = true;
        group.append(labelled(input, label, 'check'));
      }
      fs.append(group);
    }
    const menu = el('select', { name: `p${p.id}.menu` }) as HTMLSelectElement;
    for (const [val, label] of [['standard', s.menuStandard], ['vegetarian', s.menuVegetarian], ['vegan', s.menuVegan], ['kids', s.menuKids]]) {
      const o = el('option', { value: val }, label) as HTMLOptionElement;
      if ((p.menu ?? (p.isChild ? 'kids' : 'standard')) === val) o.selected = true;
      menu.append(o);
    }
    fs.append(labelled(menu, s.menu));
    const diet = el('input', { name: `p${p.id}.diet`, maxlength: '200' }) as HTMLInputElement;
    diet.value = p.diet ?? '';
    fs.append(labelled(diet, s.diet));
    return fs;
  }

  loadInvitation(); // already signed in from a previous visit?
}

function collect(form: HTMLFormElement) {
  const data = new FormData(form);
  const people: Record<string, Record<string, string>> = {};
  const reply: Record<string, string | boolean> = {};
  for (const [k, v] of data.entries()) {
    const m = /^p(\d+)\.(\w+)$/.exec(k);
    if (m) (people[m[1]] ??= {})[m[2]] = String(v);
    else reply[k] = String(v);
  }
  for (const box of ['needHelp', 'shuttle', 'consent']) reply[box] = data.has(box);
  return { people, reply };
}

function fill(form: HTMLFormElement, reply: Record<string, string | boolean | null>) {
  for (const [k, v] of Object.entries(reply)) {
    const input = form.elements.namedItem(k) as HTMLInputElement | null;
    if (!input || v == null) continue;
    if (input.type === 'checkbox') input.checked = Boolean(v);
    else input.value = String(v);
  }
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
