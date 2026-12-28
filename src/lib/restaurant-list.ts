import { metres, type LngLat } from './geo';
import { found } from './surprise';

export function startRestaurants() {
  const form = document.getElementById('filters') as HTMLFormElement;
  const list = document.getElementById('eats')!;
  const items = [...list.children] as HTMLElement[];
  const count = document.getElementById('count')!;
  const keys = ['part', 'food', 'era'] as const;
  const pick = (k: string) => form.elements.namedItem(k) as HTMLSelectElement;

  const apply = () => {
    items.forEach((li) => (li.hidden = keys.some((k) => pick(k).value && li.dataset[k] !== pick(k).value)));
    const n = items.filter((li) => !li.hidden).length;
    count.textContent = n === 0 ? 'Nothing matches. Try fewer filters.' : n === 1 ? '1 place' : `${n} places`;
  };
  // The map links here with a part of the city, such as ?part=northeast.
  const asked = new URLSearchParams(location.search).get('part');
  if (asked && [...pick('part').options].some((o) => o.value === asked)) pick('part').value = asked;
  form.addEventListener('change', apply);
  form.addEventListener('submit', (e) => e.preventDefault());
  apply();

  const near = document.getElementById('near') as HTMLButtonElement;
  if ('geolocation' in navigator) near.hidden = false;
  near.onclick = () => {
    count.textContent = 'Finding you.';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const me: LngLat = [coords.longitude, coords.latitude];
      const far = (li: HTMLElement) => (li.dataset.at ? metres(me, li.dataset.at.split(',').map(Number) as LngLat) : Infinity);
      items.sort((a, b) => far(a) - far(b)).forEach((li) => {
        list.append(li);
        const miles = far(li) / 1609.34;
        li.querySelector('.far')!.textContent = Number.isFinite(miles) ? ` ${miles < 0.1 ? 'Right here' : `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} miles away`}.` : '';
      });
      apply();
      near.hidden = true;
    }, () => { apply(); count.textContent += '. Your location is off, so these stay in order of name.'; }, { timeout: 10000, maximumAge: 60000 });
  };

  surprise();
}

// Number 100: three clues, one at a time, then the place.
const STEPS = [
  { title: 'That was 99.', text: "There's one more. It asked us not to make a fuss.", next: 'Give me a clue' },
  { title: 'Clue 1.', text: "It's in a house in Southeast Portland that was built in 1902.", next: 'Another clue' },
  { title: 'Clue 2.', text: "It's named after a Russian composer. The composer wasn't asked.", next: 'One more' },
  { title: 'Clue 3.', text: 'Keep an eye on your table.', next: 'All right, show me' },
];
function surprise() {
  const box = document.getElementById('surprise')!;
  const title = box.querySelector('h2')!, text = box.querySelector('p')!, act = box.querySelector('.act')!;
  const page = box.dataset.page!;
  const link = (label: string) => Object.assign(document.createElement('a'), { className: 'button', href: page, textContent: label });
  const reveal = () => show('Number 100: Rimsky-Korsakoffee House', '', [link('Read its story')]);
  function show(t: string, body: string, controls: HTMLElement[], focus = true) {
    title.textContent = t; text.textContent = body; text.hidden = !body; act.replaceChildren(...controls);
    if (focus) title.focus({ preventScroll: true });
  }
  function step(i: number, focus = true) {
    const next = Object.assign(document.createElement('button'), { type: 'button', className: 'button', textContent: STEPS[i].next });
    next.onclick = () => (i + 1 < STEPS.length ? step(i + 1) : reveal());
    const skip = Object.assign(document.createElement('button'), { type: 'button', className: 'plain', textContent: 'Just show me' });
    skip.onclick = reveal;
    show(STEPS[i].title, STEPS[i].text, [next, skip], focus);
  }
  if (found()) show('You found number 100.', 'Please act surprised when you bring your friends.', [link('Open it again')], false); else step(0, false);
}
