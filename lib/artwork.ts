export const artForms = [
  "Painting",
  "Drawing",
  "Sculpture",
  "Ceramics & pottery",
  "Textiles & weaving",
  "Crafts & applied art",
  "Photography",
  "Digital art",
  "Printmaking",
  "Mixed media",
  "Installation",
  "Other",
];

const STATUS: Record<string, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  not_for_sale: "Not for sale",
};

export const statusLabel = (status: string): string => STATUS[status] ?? status;

export function priceLabel(price: number | string | null, currency: string | null): string {
  return price === null ? "Price on request" : `${currency || "LSL"} ${Number(price).toLocaleString("en")}`;
}

const centimetres = (n: number) => String(Math.round(n * 10) / 10);

export function sizeLabel(width: number | string | null, height: number | string | null): string | null {
  const [w, h] = [Number(width), Number(height)];
  return w > 0 && h > 0 ? `${centimetres(w)} × ${centimetres(h)} cm` : null;
}
