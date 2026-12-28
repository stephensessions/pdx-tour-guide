// A photo that can't load steps aside: for the icon underneath in a list, or altogether on a page.
const drop = (img: HTMLImageElement) => { const box = img.closest<HTMLElement>('figure.photo'); if (box) box.hidden = true; else if (img.closest('.thumb')) img.hidden = true; };
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) drop(e.target); }, true);
document.querySelectorAll<HTMLImageElement>('.thumb img, figure.photo img').forEach((img) => { if (img.complete && !img.naturalWidth && img.currentSrc) drop(img); });
