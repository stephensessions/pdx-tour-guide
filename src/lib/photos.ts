// Free photos from Wikimedia Commons, Flickr and Unsplash, loaded from their own servers. Every one was looked at before it went in.
// Anything without a good photo of the place itself gets an icon instead. Credits are on each page and on /photo-credits/.
import list from '../data/photos.json';
/** `src` is the small one for lists, and `big` is for the item's own page. `page` is where the photo came from. */
export interface Photo { page: string; src: string; w: number; h: number; big: string; bw: number; bh: number; by?: string; license: string; terms?: string }
export const photos = list as Record<string, Photo>;
/** A key is the folder and name, such as places/pittock-mansion, areas/coast or neighborhoods/Mississippi. */
export const photo = (key: string): Photo | undefined => photos[key];
export const licenseName = (p: Photo) => (p.license === 'Attribution' ? 'free to use with credit' : p.license);
