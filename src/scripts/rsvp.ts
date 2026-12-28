// RSVP client. The reply has separate parts (wedding, welcome, Sunday, trip). Each one is sent once, after a review
// step, and is then shown read-only. All guest data is rendered with textContent / DOM APIs (never innerHTML), and
// the server re-validates everything.
type EventKey = 'welcome' | 'wedding' | 'lunch';
type Part = EventKey | 'trip';
type Kind = 'plusOne' | 'child';
interface Person {
  id: number; name: string | null; isChild: boolean; age: number | null; isPlusOne: boolean; addedByGuest: boolean;
  attends: Partial<Record<EventKey, boolean>>; menu: string | null; diet: string | null;
}
interface PartInfo { part: Part; state: 'open' | 'sent' | 'later' | 'closed'; sentAt: string | null }
interface Reply { arrival: string | null; departure: string | null; staying: string | null; needHelp: boolean; shuttle: boolean; contact: string | null; song: string | null; message: string | null }
interface Invitation {
  signedIn: boolean;
  household: { name: string; intro: string | null; deadlines: { rsvp: string; extras: string }; plusOneAllowed: boolean; parts: PartInfo[]; consented: boolean };
  people: Person[];
  reply: Reply | null;
}
interface Row { name: string; isChild: boolean; age: string; attends?: boolean; menu: string; diet: string }

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');
const blank = (isChild: boolean): Omit<Person, 'id'> => ({ name: null, isChild, age: null, isPlusOne: !isChild, addedByGuest: true, attends: {}, menu: null, diet: null });

const root = document.getElementById('rsvp');
if (root) init(root);

function init(root: HTMLElement) {
  const s = JSON.parse(root.dataset.strings ?? '{}');
  const MENUS: [string, string][] = [['standard', s.menuStandard], ['vegetarian', s.menuVegetarian], ['vegan', s.menuVegan], ['kids', s.menuKids]];
  const $ = (id: string) => document.getElementById(id)!;
  let inv: Invitation;
  let count = 0;

  // /i/… sends people with a broken or old link here with ?link=invalid.
  if (new URLSearchParams(location.search).get('link') === 'invalid') {
    $('bad-link').hidden = false;
    history.replaceState(null, '', location.pathname);
  }
  $('sign-out').addEventListener('click', async () => { await post('/api/session/logout', {}); location.reload(); });

  $('retry').addEventListener('click', () => location.reload());

  async function load(focus?: Part) {
    const res = await fetch('/api/invitation', { credentials: 'same-origin' }).catch(() => null);
    // The static preview has no invitation endpoint. A failed refresh after saving
    // must not suggest sending a locked reply a second time.
    const data = res?.ok ? await res.json().catch(() => null) as Invitation | null : null;
    if (!data?.signedIn) {
      const unavailable = !!focus || (!data && res?.status !== 404 && import.meta.env.BASE_URL === '/');
      if (focus) $('load-error').querySelector('p')!.textContent = s.savedOffline;
      $('load-error').hidden = !unavailable;
      $('reply').hidden = true;
      $('no-link').hidden = unavailable;
      return;
    }
    inv = data;
    $('hello').textContent = `${s.hello}, ${inv.household.name}`;
    $('personal-intro').textContent = inv.household.intro ?? '';
    $('personal-intro').hidden = !inv.household.intro;
    const parts = inv.household.parts.map(p => {
      // Keep unsent answers in other open sections when saving one of them.
      if (focus && focus !== 'wedding' && p.part !== focus && p.state === 'open') {
        const existing = $('parts').querySelector<HTMLElement>(`.is-open[data-part="${p.part}"]`);
        if (existing) return existing;
      }
      return partItem(p);
    });
    $('parts').replaceChildren(...parts);
    $('load-error').hidden = true;
    $('no-link').hidden = true;
    $('reply').hidden = false;
    if (focus) {
      $('remaining').hidden = !inv.household.parts.some(p => p.state === 'open');
      $('received').hidden = false;
      $('received').focus();
    } else {
      const wedding = $('parts').querySelector<HTMLDetailsElement>('[data-part="wedding"].is-open details');
      if (wedding) wedding.open = true;
    }
  }

  const title = (p: Part) => (p === 'trip' ? s.trip : s.events[p]);
  function status(p: PartInfo) {
    if (p.state === 'sent') return `${s.sentOn} ${dmy(p.sentAt ?? '')}`;
    if (p.state === 'later') return s.later;
    if (p.state === 'closed') return s.closedPart;
    return `${s.until} ${dmy(p.part === 'wedding' ? inv.household.deadlines.rsvp : inv.household.deadlines.extras)}`;
  }

  /** One part of the reply: a row that opens. Parts that cannot be used yet are plain rows. */
  function partItem(p: PartInfo) {
    const head = [el('span', { class: 'p-title' }, title(p.part)), el('span', { class: 'p-status' }, status(p))];
    if (p.state === 'later' || p.state === 'closed') return el('li', { class: 'part is-off', 'data-part': p.part }, [el('div', { class: 'p-head' }, head)]);
    const body = el('div', { class: 'p-body' }, p.state === 'sent'
      ? [summary(p.part, savedRows(p.part), inv.reply), el('p', { class: 'muted' }, s.changeNote)]
      : [partForm(p.part)]);
    return el('li', { class: `part is-${p.state}`, 'data-part': p.part }, [el('details', {}, [el('summary', { class: 'p-head' }, head), body])]);
  }

  // ---------- form ----------
  function partForm(part: Part) {
    const form = el('form', { novalidate: '' }) as HTMLFormElement;
    const removed: number[] = [];
    const fields = el('div', { class: 'fields' });
    if (part === 'trip') fields.append(...tripFields());
    else fields.append(...peopleFields(part, removed));
    // Consent goes with the wedding part, or with every part if they are not invited to it.
    if (part === 'wedding' || !inv.household.parts.some((x) => x.part === 'wedding')) fields.append(check('consent', s.consent, inv.household.consented));

    const err = el('p', { class: 'error', role: 'alert', hidden: '' });
    const next = el('button', { class: 'btn btn--primary', type: 'submit' }, s.review);
    const step1 = el('div', { class: 'step' }, [fields, next]);
    const step2 = el('div', { class: 'step', hidden: '' });
    form.append(step1, step2, err);
    const fail = (msg: string) => { err.textContent = msg; err.hidden = false; };

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (step1.hidden) return;
      err.hidden = true;
      const { rows, reply } = collect(form, removed);
      if (part !== 'trip' && rows.some((r) => r.attends === undefined)) return fail(s.errAnswer);
      if (rows.some((r) => !r.name.trim())) return fail(s.errName);
      if (reply.arrival && reply.departure && reply.departure < reply.arrival) return fail(s.errDates);
      if (form.elements.namedItem('consent') && !reply.consent) return fail(s.errConsent);
      review();
    });

    function review() {
      const { rows, reply, payload } = collect(form, removed);
      const heading = el('h3', { tabindex: '-1' }, s.reviewTitle);
      const back = el('button', { class: 'btn', type: 'button' }, s.back) as HTMLButtonElement;
      const send = el('button', { class: 'btn btn--primary', type: 'button' }, s.send) as HTMLButtonElement;
      step2.replaceChildren(heading, summary(part, rows, reply as unknown as Reply), el('p', { class: 'muted' }, s.reviewNote), el('p', { class: 'actions' }, [send, back]));
      step1.hidden = true; step2.hidden = false;
      heading.focus();
      back.addEventListener('click', () => { step2.hidden = true; step1.hidden = false; err.hidden = true; next.focus(); });
      send.addEventListener('click', async () => {
        send.disabled = back.disabled = true; // no double submits
        err.hidden = true;
        send.textContent = s.saving;
        const res = await post('/api/rsvp', { part, ...payload });
        if (res.ok) return load(part);
        send.textContent = s.send;
        send.disabled = back.disabled = false;
        const code = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? '';
        const messages: Record<string, string> = {
          answer: s.errAnswer, name: s.errName, plusOne: s.errPlusOne, dates: s.errDates, duplicate: s.errDuplicate,
          consent: s.errConsent, sent: s.errSent, closed: s.closedPart, later: s.later, auth: s.errAuth,
        };
        fail(messages[code] ?? s.errNetwork);
      });
    }
    return form;
  }

  function peopleFields(part: EventKey, removed: number[]) {
    if (part !== 'wedding') return inv.people.map((p) => personField(part, `p${p.id}`, p));
    const out: HTMLElement[] = inv.people.filter((p) => !p.addedByGuest).map((p) => personField(part, `p${p.id}`, p));

    if (inv.household.plusOneAllowed) {
      const partner = inv.people.find((p) => p.addedByGuest && p.isPlusOne);
      const box = el('div', {}, partner ? [personField(part, `p${partner.id}`, partner, 'plusOne')] : []);
      const choice = yesNo('partnerChoice', [['with', s.withPartner], ['alone', s.alone]], partner ? 'with' : 'alone');
      choice.addEventListener('change', (ev) => {
        const current = box.querySelector<HTMLElement>('fieldset');
        const wants = (ev.target as HTMLInputElement).value === 'with';
        if (!wants && current) { drop(current, removed); current.remove(); }
        if (wants && !current) box.append(personField(part, `n${count++}`, blank(false), 'plusOne'));
      });
      out.push(el('fieldset', { class: 'group' }, [el('legend', {}, s.partnerTitle), choice, box]));
    }

    const kids = el('div', { class: 'kids' }, inv.people.filter((p) => p.addedByGuest && p.isChild).map((p) => childField(part, `p${p.id}`, p, removed)));
    const add = el('button', { class: 'btn', type: 'button' }, s.addChild);
    add.addEventListener('click', () => { const f = childField(part, `n${count++}`, blank(true), removed); kids.append(f); f.querySelector('input')?.focus(); });
    out.push(el('fieldset', { class: 'group' }, [el('legend', {}, s.childrenTitle), kids, add]));

    const r = inv.reply;
    out.push(el('div', { class: 'group' }, [
      labelled(input('contact', r?.contact, { maxlength: '120', autocomplete: 'email' }), s.contact),
      labelled(input('song', r?.song, { maxlength: '120' }), `${s.song} (${s.optional})`),
      labelled(textarea('message', r?.message), `${s.message} (${s.optional})`),
    ]));
    return out;
  }

  function tripFields() {
    const r = inv.reply;
    const range = { type: 'date', min: '2028-05-01', max: '2028-07-31' };
    return [el('div', { class: 'group' }, [
      el('div', { class: 'grid2' }, [labelled(input('arrival', r?.arrival, range), s.arrival), labelled(input('departure', r?.departure, range), s.departure)]),
      labelled(input('staying', r?.staying, { maxlength: '120' }), s.staying),
      check('needHelp', s.needHelp, r?.needHelp),
      check('shuttle', s.shuttle, r?.shuttle),
    ])];
  }

  function personField(part: EventKey, key: string, p: Omit<Person, 'id'>, kind?: Kind) {
    const fallback = kind === 'child' ? s.childName : kind === 'plusOne' ? s.partnerName : '';
    const legend = el('legend', {}, p.name ?? fallback);
    const fs = el('fieldset', { class: 'person', 'data-key': key, 'data-child': p.isChild ? '1' : '0', ...(kind ? { 'data-kind': kind } : {}) }, [legend]);
    if (kind) {
      const name = input(`${key}.name`, p.name, { maxlength: '80', autocomplete: 'off' });
      name.addEventListener('input', () => { legend.textContent = name.value || fallback; });
      const fields = [labelled(name, fallback)];
      if (kind === 'child') fields.push(labelled(input(`${key}.age`, p.age === null ? '' : String(p.age), { type: 'number', min: '0', max: '17', inputmode: 'numeric' }), `${s.childAge} (${s.optional})`));
      fs.append(el('div', { class: 'grid2' }, fields));
    }
    const v = p.attends[part];
    const answer = yesNo(`${key}.${part}`, [['yes', s.yes], ['no', s.no]], v === undefined ? '' : v ? 'yes' : 'no', `${s.attends}: ${p.name ?? fallback}`);
    fs.append(el('div', { class: 'attendance' }, [el('span', {}, s.attends), answer]));
    if (part === 'wedding') {
      const menu = el('select', { name: `${key}.menu` }, MENUS.map(([val, label]) => el('option', { value: val, ...((p.menu ?? (p.isChild ? 'kids' : 'standard')) === val ? { selected: '' } : {}) }, label)));
      const food = el('div', { class: 'grid2', ...(v ? {} : { hidden: '' }) }, [labelled(menu, s.menu), labelled(input(`${key}.diet`, p.diet, { maxlength: '200' }), s.diet)]);
      answer.addEventListener('change', (ev) => { food.hidden = (ev.target as HTMLInputElement).value !== 'yes'; }); // only who comes, eats
      fs.append(food);
    }
    return fs;
  }

  function childField(part: EventKey, key: string, p: Omit<Person, 'id'>, removed: number[]) {
    const fs = personField(part, key, p, 'child');
    const remove = el('button', { type: 'button', class: 'link' }, s.remove);
    remove.addEventListener('click', () => {
      const add = fs.parentElement?.nextElementSibling as HTMLElement | null;
      drop(fs, removed); fs.remove(); add?.focus(); // keep keyboard focus in the form
    });
    fs.append(remove);
    return fs;
  }
  const drop = (fs: HTMLElement, removed: number[]) => { if (fs.dataset.key?.startsWith('p')) removed.push(Number(fs.dataset.key.slice(1))); };

  function collect(form: HTMLFormElement, removed: number[]) {
    const people: Record<string, Record<string, string>> = {};
    const added: Record<string, string>[] = [];
    const rows: Row[] = [];
    for (const fs of form.querySelectorAll<HTMLElement>('fieldset.person')) {
      const key = fs.dataset.key ?? '';
      const v: Record<string, string> = {};
      fs.querySelectorAll<HTMLInputElement>('[name]').forEach((n) => { if (n.type !== 'radio' || n.checked) v[n.name.slice(key.length + 1)] = n.value; });
      if (key.startsWith('p')) people[key.slice(1)] = v;
      else added.push({ ...v, kind: fs.dataset.kind ?? '' });
      const said = v.wedding ?? v.welcome ?? v.lunch;
      rows.push({ name: v.name ?? inv.people.find((p) => `p${p.id}` === key)?.name ?? '', isChild: fs.dataset.child === '1', age: v.age ?? '', attends: said ? said === 'yes' : undefined, menu: v.menu ?? '', diet: v.diet ?? '' });
    }
    const data = new FormData(form);
    const text = (k: string) => String(data.get(k) ?? '').trim();
    const reply = { arrival: text('arrival'), departure: text('departure'), staying: text('staying'), contact: text('contact'), song: text('song'), message: text('message'),
      needHelp: data.has('needHelp'), shuttle: data.has('shuttle'), consent: data.has('consent') };
    return { rows, reply, payload: { people, added, removed, reply } };
  }

  // ---------- read-only summary, for the review step and for parts already sent ----------
  const savedRows = (part: Part): Row[] => (part === 'trip' ? [] : inv.people.map((p) => ({
    name: p.name ?? '', isChild: p.isChild, age: p.age === null ? '' : String(p.age), attends: p.attends[part], menu: p.menu ?? '', diet: p.diet ?? '' })));

  function summary(part: Part, rows: Row[], reply: Partial<Reply> | null) {
    const lines: [string, string[]][] = [];
    if (part === 'trip') {
      const dates = [reply?.arrival, reply?.departure].map((d) => (d ? dmy(d) : '?'));
      if (reply?.arrival || reply?.departure) lines.push([`${s.arrival}, ${s.departure}`, [dates.join(' – ')]]);
      if (reply?.staying) lines.push([s.staying, [reply.staying]]);
      const extras = [reply?.needHelp ? s.needHelp : '', reply?.shuttle ? s.shuttle : ''].filter(Boolean);
      if (extras.length || !lines.length) lines.push([s.trip, extras.length ? extras : [s.noExtras]]);
    } else {
      const describe = (r: Row) => [r.age ? `${r.name} (${r.age})` : r.name, ...(part === 'wedding' && r.attends ? [MENUS.find(([k]) => k === r.menu)?.[1] ?? '', r.diet] : [])].filter(Boolean).join(', ');
      const yes = rows.filter((r) => r.attends === true), no = rows.filter((r) => r.attends === false);
      lines.push([s.coming, yes.length ? yes.map(describe) : [s.nobody]]);
      if (no.length) lines.push([s.notComing, no.map(describe)]);
      if (part === 'wedding') for (const [label, v] of [[s.contact, reply?.contact], [s.song, reply?.song], [s.message, reply?.message]]) if (v) lines.push([label, [v]]);
    }
    return el('dl', { class: 'summary' }, lines.flatMap(([k, vs]) => [el('dt', {}, k), ...vs.map((v) => el('dd', {}, v))]));
  }

  load(); // already signed in from the personal QR code?
}

function post(url: string, body: unknown) {
  return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => new Response(null, { status: 503 }));
}
function el(tag: string, attrs: Record<string, string> = {}, children?: string | (Node | string)[]) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (typeof children === 'string') node.textContent = children;
  else if (children) node.append(...children);
  return node;
}
function input(name: string, value?: string | null, attrs: Record<string, string> = {}) {
  const node = el('input', { name, ...attrs }) as HTMLInputElement;
  node.value = value ?? '';
  return node;
}
function textarea(name: string, value?: string | null) {
  const node = el('textarea', { name, maxlength: '1000', rows: '3' }) as HTMLTextAreaElement;
  node.value = value ?? '';
  return node;
}
const labelled = (control: HTMLElement, text: string) => el('label', {}, [text, control]);
function check(name: string, text: string, on?: boolean) {
  const box = el('input', { type: 'checkbox', name }) as HTMLInputElement;
  box.checked = Boolean(on);
  return el('label', { class: 'check' }, [box, el('span', {}, text)]);
}
function yesNo(name: string, options: [string, string][], value: string, label?: string) {
  return el('div', { class: 'choice', role: 'radiogroup', ...(label ? { 'aria-label': label } : {}) }, options.map(([v, text]) => {
    const radio = el('input', { type: 'radio', name, value: v }) as HTMLInputElement;
    radio.checked = v === value;
    return el('label', { class: 'pill' }, [radio, el('span', {}, text)]);
  }));
}
