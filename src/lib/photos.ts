// Free photos from Wikimedia Commons, loaded from Wikimedia's own servers. Every one was looked at before it went in.
// Anything without a good photo of the place itself gets an icon instead. Credits are on /photo-credits/.
import list from '../data/photos.json';
export interface Photo { file: string; src: string; w: number; h: number; by?: string; license: string; terms?: string }
export const photos = list as Record<string, Photo>;
/** A key is the folder and name, such as places/pittock-mansion, areas/coast or neighborhoods/Mississippi. */
export const photo = (key: string): Photo | undefined => photos[key];
export const page = (p: Photo) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file.replace(/ /g, '_'))}`;
