import { artForms } from "./artwork";
import { number, text } from "./input";
import { refused, type Result } from "./result";

/** What a person writes about a piece, when they send it in and when the gallery corrects it. */
export type ArtworkDetails = {
  title: string;
  artist_credit: string;
  category: string;
  medium: string;
  description: string;
  width_cm: number | null;
  height_cm: number | null;
  price_amount: number | null;
};

/** The details and nothing else, or what is wrong with them. */
export function readDetails(input: ArtworkDetails): Result<ArtworkDetails> {
  const [title, credit, category, medium, description] = [text(input.title), text(input.artist_credit), text(input.category), text(input.medium), text(input.description)];
  const [width, height, price] = [number(input.width_cm, 1, 1000), number(input.height_cm, 1, 1000), number(input.price_amount, 0, 1e9)];
  if (!title || title.length > 120) return refused("Enter a title of up to 120 characters.");
  if (!credit || credit.length > 120) return refused("Enter the artist or studio name to credit.");
  if (!artForms.includes(category)) return refused("Choose an art form from the list.");
  if (medium.length > 200 || description.length > 5000) return refused("Shorten the material or the text about this work.");
  if (width === undefined || height === undefined || price === undefined) return refused("Check the size and price. Sizes go from 1 to 1000 cm, and the price is zero or more.");
  return {
    ok: true,
    data: { title, artist_credit: credit, category, medium: medium || category, description, width_cm: width, height_cm: height, price_amount: price },
  };
}
