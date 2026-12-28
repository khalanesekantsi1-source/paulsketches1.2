/** 0 is the corridor. */
export type RoomId = 0 | 1 | 2 | 3;

export type GalleryWork = {
  id: string;
  slug: string;
  title: string;
  artistName: string;
  category: string | null;
  medium: string | null;
  widthCm: number | null;
  heightCm: number | null;
  status: string;
  room: RoomId;
  slot: number | null;
  imagePath: string | null;
  description: string | null;
  price: number | null;
  currency: string;
  /** Who enquiries go to. */
  artistId: string | null;
  /** The credited artist's page, when they have one. */
  profileId: string | null;
  /** A development-only copy, never a real placement. */
  isCopy: boolean;
};

/** Metres. */
export type Size = { width: number; height: number };

/** Named as seen when standing inside a room, looking away from its door. */
export type Wall = "back" | "right" | "frontRight" | "frontLeft" | "left";
