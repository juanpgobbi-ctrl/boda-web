// Home page: a guest who came through their personal link is greeted by name with the note we wrote for them.
const box = document.getElementById('welcome');
if (box) greet(box);

async function greet(box: HTMLElement) {
  const res = await fetch('/api/invitation', { credentials: 'same-origin' }).catch(() => null);
  if (!res?.ok) return;
  const inv = (await res.json()) as { signedIn: boolean; household?: { name: string; intro: string | null } };
  if (!inv.signedIn || !inv.household) return;
  const hello = box.querySelector<HTMLElement>('.welcome-hello');
  const intro = box.querySelector<HTMLElement>('.welcome-intro');
  if (hello) hello.textContent = `${box.dataset.hello}, ${inv.household.name}`;
  if (intro) { intro.textContent = inv.household.intro ?? ''; intro.hidden = !inv.household.intro; }
  box.hidden = false;
  const action = document.querySelector<HTMLAnchorElement>('#hero-action');
  if (action) {
    action.href = action.dataset.reply!;
    action.textContent = action.dataset.label!;
  }
}
