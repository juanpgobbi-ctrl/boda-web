type Config = { ranges: Record<string, [number, number]> };

const form = document.getElementById('planner') as HTMLFormElement | null;
if (form) init(form);

function init(form: HTMLFormElement) {
  const config = JSON.parse(form.dataset.config ?? '{}') as Config;
  form.hidden = false;
  document.querySelector<HTMLElement>('.edit')!.hidden = false;
  const reset = document.getElementById('planner-reset')!;
  const radio = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? '';
  const likes = () => [...form.querySelectorAll<HTMLInputElement>('input[name="likes"]:checked')].map((i) => i.value);
  const check = (name: string, value: string) => {
    const input = form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${CSS.escape(value)}"]`);
    if (input) input.checked = true;
  };

  // Restore a shared or reloaded state.
  const params = new URLSearchParams(location.search);
  for (const name of ['days', 'scope']) { const v = params.get(name); if (v) check(name, v); }
  for (const v of (params.get('likes') ?? '').split(',').filter(Boolean)) check('likes', v);

  function update() {
    const answers = { days: radio('days'), scope: radio('scope') };
    const selected = likes();
    reset.hidden = !answers.days && !answers.scope && !selected.length;
    filter(answers.scope, answers.days, selected);

    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(answers)) if (v) q.set(k, v);
    if (selected.length) q.set('likes', selected.join(','));
    history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash);
    for (const link of document.querySelectorAll<HTMLAnchorElement>('.langs a[hreflang]')) link.search = q.toString();
  }

  function filter(scope: string, days: string, liked: string[]) {
    const [, max] = config.ranges[days] ?? [1, 99];
    const likesMatch = (el: HTMLElement) => !liked.length || (el.dataset.likes ?? '').split(' ').some((l) => liked.includes(l));

    let routes = 0;
    for (const r of document.querySelectorAll<HTMLElement>('.route')) {
      const fits = Number(r.dataset.min) <= max;
      r.hidden = (!!scope && r.dataset.scope !== scope) || !fits || !likesMatch(r);
      if (!r.hidden) routes++;
    }
    document.getElementById('routes')!.hidden = routes === 0;

    let places = 0;
    for (const section of document.querySelectorAll<HTMLDetailsElement>('.scope')) {
      const before = places;
      for (const p of section.querySelectorAll<HTMLElement>('.place')) {
        p.hidden = (!!scope && section.dataset.scope !== scope) || !likesMatch(p) || Number(p.dataset.min) > max;
        if (!p.hidden) places++;
      }
      section.hidden = places === before;
      section.open = !section.hidden && (!!scope || places - before <= 2 && (!!liked.length || !!days));
      section.querySelector<HTMLElement>('.count')!.textContent = String(places - before);
    }
    document.getElementById('matches')!.textContent = '(' + (places + routes) + ')';
    document.getElementById('places-title')!.parentElement!.hidden = places === 0;
    document.getElementById('none')!.hidden = places + routes > 0;
  }

  form.addEventListener('change', update);
  form.addEventListener('reset', () => setTimeout(() => {
    update();
    form.querySelector('input')?.focus();
  }));
  update();
}
