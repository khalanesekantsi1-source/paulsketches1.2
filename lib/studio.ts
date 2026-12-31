import { canSubmit, type Viewer } from "./auth/viewer";
import { districts } from "./artists";
import { statuses } from "./artwork";
import { readDetails, type ArtworkDetails } from "./artwork-details";
import { dated } from "./dates";
import { db } from "./db";
import { isId, link, list, text } from "./input";
import { done, refused, type Result } from "./result";
import { ownsPath, removePictures } from "./storage";

const VIEW_DAYS = 30;
const NOT_YOURS = "It wasn’t found, or it isn’t yours to change. Refresh the page.";

const ARTWORK = {
  id: true, title: true, slug: true, category: true, medium: true, status: true, published: true, image_path: true, thumb_path: true,
  artist_credit: true, room: true, slot: true, created_at: true, moderation_status: true, review_note: true,
} as const;

/** Everything on someone's studio page. */
export async function loadStudio(viewer: Viewer) {
  const [profile, artworks, inquiries, views, searches] = await Promise.all([
    db().profiles.findUnique({
      where: { id: viewer.id },
      select: { id: true, display_name: true, bio: true, district: true, mediums: true, art_forms: true, website: true, instagram: true, turned_down_at: true, review_note: true },
    }),
    db().artworks.findMany({ where: { artist_id: viewer.id }, select: ARTWORK, orderBy: { created_at: "desc" } }),
    db().inquiries.findMany({
      where: { artist_id: viewer.id },
      select: { id: true, kind: true, name: true, email: true, message: true, details: true, state: true, created_at: true, artwork_id: true },
      orderBy: { created_at: "desc" },
      take: 30,
    }),
    db().art_views.groupBy({
      by: ["artwork_id"],
      where: { artwork: { artist_id: viewer.id }, created_at: { gte: new Date(Date.now() - VIEW_DAYS * 86_400_000) } },
      _count: true,
    }),
    // What visitors look for is the gallery's own business.
    viewer.role === "admin" ? db().art_searches.findMany({ select: { query: true }, orderBy: { created_at: "desc" }, take: 8 }) : [],
  ]);
  return {
    profile,
    /** Why the gallery turned this person down, until they ask again. */
    turnedDown: profile?.turned_down_at ? profile.review_note : null,
    artworks: artworks.map(dated),
    inquiries: inquiries.map((inquiry) => ({ ...dated(inquiry), details: inquiry.details as Record<string, unknown> | null })),
    viewCounts: Object.fromEntries(views.map((view) => [view.artwork_id, view._count])) as Record<string, number>,
    recentSearches: searches.map((search) => search.query),
  };
}

export type Studio = Awaited<ReturnType<typeof loadStudio>>;
export type StudioProfile = Omit<NonNullable<Studio["profile"]>, "turned_down_at" | "review_note">;
export type StudioArtwork = Studio["artworks"][number];
export type StudioInquiry = Studio["inquiries"][number];

export type ProfileInput = {
  display_name: string;
  bio: string;
  district: string;
  mediums: string[];
  art_forms: string[];
  website: string;
  instagram: string;
};

export async function saveProfile(viewer: Viewer, input: ProfileInput): Promise<Result> {
  const [name, bio, district] = [text(input.display_name), text(input.bio), text(input.district)];
  const [website, instagram] = [link(input.website), link(input.instagram)];
  const [mediums, forms] = [list(input.mediums), list(input.art_forms)];
  if (!name || name.length > 80) return refused("Enter a name of up to 80 characters.");
  if (bio.length > 1200) return refused("Keep your biography under 1,200 characters.");
  if (district && !districts.includes(district)) return refused("Choose a district from the list.");
  if ([...mediums, ...forms].some((each) => each.length > 80) || mediums.length > 30 || forms.length > 30) return refused("Shorten your list of art forms or materials.");
  if (website === undefined || instagram === undefined) return refused("Enter whole web addresses, starting with https://.");

  const fields = { display_name: name, bio, district: district || null, mediums, art_forms: forms, website, instagram };
  await db().profiles.upsert({ where: { id: viewer.id }, create: { id: viewer.id, ...fields }, update: { ...fields, updated_at: new Date() }, select: { id: true } });
  return done;
}

/** Puts someone who was turned down back among the people waiting. The note stays, so the gallery sees what it said before. */
export async function askAgain(viewer: Viewer): Promise<Result> {
  const { count } = await db().profiles.updateMany({ where: { id: viewer.id, approved: false, turned_down_at: { not: null } }, data: { turned_down_at: null } });
  return count ? done : refused("Nothing was changed. Refresh the page and try again.");
}

export type ArtworkInput = ArtworkDetails & {
  /** Where the picture was uploaded to. */
  path: string;
};

function slugFor(title: string) {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "artwork";
  return `${base}-${Date.now().toString(36)}`;
}

/** Hands a piece to the gallery. It's private until an administrator puts it up. */
export async function submitArtwork(viewer: Viewer, input: ArtworkInput): Promise<Result<StudioArtwork>> {
  if (!canSubmit(viewer)) return refused("You can send in work once the gallery approves you.");
  const details = readDetails(input);
  if (!details.ok) return details;
  if (!ownsPath(viewer, input.path)) return refused("Choose the picture again.");

  try {
    const artwork = await db().artworks.create({
      data: {
        ...details.data, artist_id: viewer.id, slug: slugFor(details.data.title),
        credited_profile_id: viewer.role === "admin" ? null : viewer.id, image_path: input.path, thumb_path: input.path,
        currency: "LSL", status: "available", published: false, room: 0, slot: null,
      },
      select: ARTWORK,
    });
    return { ok: true, data: dated(artwork) };
  } catch (error) {
    console.error("An artwork couldn’t be saved:", error);
    await removePictures([input.path]);
    return refused("The details weren’t saved. Please try again.");
  }
}

/** Their own piece, or any piece for an administrator. */
const within = (viewer: Viewer, id: string) => (viewer.role === "admin" ? { id } : { id, artist_id: viewer.id });

export async function setArtworkStatus(viewer: Viewer, id: string, status: string): Promise<Result> {
  if (!isId(id)) return refused(NOT_YOURS);
  if (!statuses.some((each) => each.value === status)) return refused("Choose a status from the list.");
  const { count } = await db().artworks.updateMany({ where: within(viewer, id), data: { status } });
  return count ? done : refused(NOT_YOURS);
}

export async function deleteArtwork(viewer: Viewer, id: string): Promise<Result<{ picturesRemoved: boolean }>> {
  const artwork = isId(id) ? await db().artworks.findFirst({ where: within(viewer, id), select: { artist_id: true, image_path: true, thumb_path: true } }) : null;
  if (!artwork) return refused(NOT_YOURS);
  const { count } = await db().artworks.deleteMany({ where: within(viewer, id) });
  if (!count) return refused(NOT_YOURS);
  const paths = [...new Set([artwork.image_path, artwork.thumb_path].filter((path) => path !== null))];
  // A row could name any file, so only files in its artist's own folder are removed.
  const own = paths.filter((path) => ownsPath({ id: artwork.artist_id }, path));
  const removed = await removePictures(own);
  return { ok: true, data: { picturesRemoved: removed && own.length === paths.length } };
}
