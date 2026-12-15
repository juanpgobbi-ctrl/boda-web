// Explore planner: questions open one after the other; the answers filter routes and places and live in the URL
// (?from=&days=&scope=&likes=) so a result can be shared. Without JavaScript the page lists everything.
type Config = { presets: Record<string, { days: string; scope: string }>; ranges: Record<string, [number, number]> };

const form = document.getElementById('planner') as HTMLFormElement | null;
if (form) init(form);

function init(form: HTMLFormElement) {
  const config = JSON.parse(form.dataset.config ?? '{}') as Config;
  const steps = [...form.querySelectorAll<HTMLFieldSetElement>('.step')];
  const results = document.getElementById('results')!;
  const reset = document.getElementById('planner-reset')!;
  const radio = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? '';
  const likes = () => [...form.querySelectorAll<HTMLInputElement>('input[name="likes"]:checked')].map((i) => i.value);
  const check = (name: string, value: string) => {
    const input = form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${CSS.escape(value)}"]`);
    if (input) input.checked = true;
  };

  // Restore a shared or reloaded state.
  const params = new URLSearchParams(location.search);
  for (const name of ['from', 'days', 'scope']) { const v = params.get(name); if (v) check(name, v); }
  for (const v of (params.get('likes') ?? '').split(',').filter(Boolean)) check('likes', v);

  function update() {
    const answers = { from: radio('from'), days: radio('days'), scope: radio('scope') };
    // Each question opens once the one before it is answered; the results once the distance is chosen.
    let open = true;
    for (const step of steps) {
      step.hidden = !open;
      const key = step.dataset.step as keyof typeof answers | 'likes';
      if (key !== 'likes' && !answers[key]) open = false;
    }
    results.hidden = !answers.scope;
    reset.hidden = !answers.from && !answers.days && !answers.scope;
    if (answers.scope) filter(answers.scope, answers.days, likes());

    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(answers)) if (v) q.set(k, v);
    if (likes().length) q.set('likes', likes().join(','));
    history.replaceState(null, '', q.size ? `?${q}` : location.pathname);
  }

  function filter(scope: string, days: string, liked: string[]) {
    const [min, max] = config.ranges[days] ?? [1, 99];
    const likesMatch = (el: HTMLElement) => !liked.length || (el.dataset.likes ?? '').split(' ').some((l) => liked.includes(l));

    let routes = 0;
    for (const r of document.querySelectorAll<HTMLElement>('.route')) {
      const fits = Number(r.dataset.min) <= max && Number(r.dataset.max) >= min;
      r.hidden = r.dataset.scope !== scope || !fits || !likesMatch(r);
      if (!r.hidden) routes++;
    }
    document.getElementById('routes')!.hidden = routes === 0;

    let places = 0;
    for (const section of document.querySelectorAll<HTMLElement>('.scope')) {
      section.hidden = section.dataset.scope !== scope;
      if (section.hidden) continue;
      for (const p of section.querySelectorAll<HTMLElement>('.place')) {
        p.hidden = !likesMatch(p);
        const tooLong = Number(p.dataset.min) > max;
        p.classList.toggle('is-long', tooLong);
        p.querySelector<HTMLElement>('.long')!.hidden = !tooLong;
        if (!p.hidden) places++;
      }
    }
    document.getElementById('none')!.hidden = places > 0;
  }

  form.addEventListener('change', (ev) => {
    const input = ev.target as HTMLInputElement;
    // Where they travel from suggests days and distance; everything stays editable.
    if (input.name === 'from') {
      const preset = config.presets[input.value];
      if (preset) { check('days', preset.days); check('scope', preset.scope); }
    }
    update();
    if (input.name !== 'likes') {
      const next = steps.find((s) => !s.hidden && !s.querySelector('input:checked'));
      next?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
    }
  });
  form.addEventListener('reset', () => setTimeout(() => { update(); steps[0].querySelector('input')?.focus(); }));
  update();
}
