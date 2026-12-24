// The "Add to your home screen" pop-up on Home, for phones and computers.
// Chrome and Edge can offer a one-tap button. Apple's browsers and Firefox cannot, so they get steps.
const KEY = 'pdx-add-to-phone';
type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const remembered = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** Returns false when the browser will not remember, so the pop-up does not come back on every visit. */
const remember = (what: 'seen' | 'added') => { try { localStorage.setItem(KEY, what); return true; } catch { return false; } };

export function startAddToPhone() {
  const box = document.getElementById('add-box') as HTMLDialogElement;
  const link = document.getElementById('add-link') as HTMLButtonElement;
  const add = document.getElementById('add-now') as HTMLButtonElement;
  const close = document.getElementById('add-close') as HTMLButtonElement;
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const onHomeScreen = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  const computer = !apple && !/Android/.test(ua) && !matchMedia('(pointer: coarse)').matches;
  // Browsers inside other apps cannot add anything to the home screen.
  const insideApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua);
  if (onHomeScreen) return;
  const steps = insideApp ? 'inside-app' : apple ? 'apple' : !computer ? 'android'
    : /Edg\//.test(ua) ? 'edge' : /Chrome\//.test(ua) ? 'chrome' : /Macintosh/.test(ua) && /Version\/.*Safari/.test(ua) ? 'mac-safari' : 'other-computer';
  if (computer) {
    document.getElementById('add-title')!.textContent = 'Add this guide to your computer';
    document.getElementById('add-why')!.textContent = "Open it with one click, like any other app. It's free, with no sign-up.";
    link.textContent = add.textContent = 'Add to computer';
  }

  let offer: InstallEvent | null = null;
  const draw = () => {
    const kind = offer ? 'one-tap' : steps;
    for (const el of box.querySelectorAll<HTMLElement>('[data-for]')) el.hidden = el.dataset.for !== kind;
    add.hidden = !offer;
    close.textContent = offer ? 'Not now' : 'Close';
  };
  const open = () => { draw(); if (!box.open) box.showModal(); };
  const done = () => { remember('added'); link.hidden = true; box.close(); };

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallEvent; draw(); });
  addEventListener('appinstalled', done);
  link.onclick = open;
  close.onclick = () => box.close();
  box.onclick = (e) => { if (e.target === box) box.close(); }; // a tap outside the box
  add.onclick = async () => {
    const asked = offer;
    offer = null; // the browser lets each offer be used once
    if (!asked) return;
    await asked.prompt();
    if ((await asked.userChoice).outcome === 'accepted') done(); else box.close();
  };

  link.hidden = remembered() === 'added';
  if (!remembered() && !insideApp && remember('seen')) open();
}
