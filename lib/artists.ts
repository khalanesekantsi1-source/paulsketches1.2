/** What says whose work a piece is. */
export type Credit = { artist_id: string | null; artist_credit: string | null; credited_profile_id: string | null };
type Artist = { id: string; display_name: string | null };

const plain = (name: string | null) => (name ?? "").trim().toLocaleLowerCase();

/** A linked profile settles whose work it is, then the credited name, then who uploaded it. */
export function isBy(artist: Artist, work: Credit): boolean {
  if (work.credited_profile_id) return work.credited_profile_id === artist.id;
  const credit = plain(work.artist_credit);
  return credit ? credit === plain(artist.display_name) : work.artist_id === artist.id;
}

/** Each artist with their works, given works newest first. Those with the newest work lead. */
export function byLatestWork<A extends Artist, W extends Credit>(artists: A[], works: W[]): { artist: A; works: W[] }[] {
  const latest = (own: W[]) => (own.length ? works.indexOf(own[0]) : Infinity);
  return artists
    .map((artist) => ({ artist, works: works.filter((work) => isBy(artist, work)) }))
    .sort((a, b) => (latest(a.works) < latest(b.works) ? -1 : latest(a.works) > latest(b.works) ? 1 : 0));
}

type Span = [across: number, down: number];
/** How much of the grid a tile takes when it is two columns wide, and when it is four. `right` puts it at the far side. */
export type Tile = { narrow: Span; wide: Span; right?: boolean };

const BIG: Tile = { narrow: [2, 2], wide: [2, 2] };
const TALL: Tile = { narrow: [1, 2], wide: [1, 2] };
const SMALL: Tile = { narrow: [1, 1], wide: [1, 1] };

/** Groups of tiles that each fill a block exactly, at both widths. */
const BLOCKS: Record<number, Tile[]> = {
  1: [{ narrow: [2, 2], wide: [4, 2] }],
  2: [{ narrow: [1, 2], wide: [2, 2] }, { narrow: [1, 2], wide: [2, 2] }],
  3: [BIG, TALL, TALL],
  4: [BIG, TALL, SMALL, SMALL],
  5: [BIG, SMALL, SMALL, SMALL, SMALL],
};

/** Tiles of mixed sizes that leave no hole, however many there are. */
export function bento(count: number): Tile[] {
  const tiles: Tile[] = [];
  for (let block = 0; tiles.length < count; block++) {
    const left = count - tiles.length;
    const [first, ...rest] = BLOCKS[left <= 5 ? left : left === 6 ? 3 : 4];
    // The big tile changes sides from one block to the next.
    tiles.push(block % 2 && rest.length ? { ...first, right: true } : first, ...rest);
  }
  return tiles;
}

export const districts = ["Berea", "Butha-Buthe", "Leribe", "Mafeteng", "Maseru", "Mohale's Hoek", "Mokhotlong", "Qacha's Nek", "Quthing", "Thaba-Tseka"];
