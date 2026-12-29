import { expect, test } from "vitest";
import photoUrl from "./photos";

const photo = "https://db.example.test/storage/v1/object/public/artworks/artist/my%20work.jpg";

test("photos are resized and compressed by Cloudflare", () =>
  expect(photoUrl({ src: photo, width: 640 })).toBe(
    "https://paulssketches.dartcloud.tech/cdn-cgi/image/width=640,fit=scale-down,quality=75,format=auto/" + photo,
  ));

test("the site's own files are left as they are", () =>
  expect(photoUrl({ src: "/gallery/litema.webp", width: 640 })).toBe("/gallery/litema.webp"));
