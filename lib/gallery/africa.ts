/**
 * The outline of Africa for the loading screen, as x, y, x, y… on a map 1000 tall, in the order the pen draws it.
 * Traced from Natural Earth (public domain).
 */
const MAINLAND = [
    377, 0, 384, 2, 387, 8, 395, 4, 397, 6, 389, 15, 397, 29, 383, 43, 386, 50, 395, 51, 399, 57, 413, 62, 427, 61,
    454, 69, 461, 82, 490, 89, 506, 98, 515, 96, 521, 91, 519, 77, 522, 71, 543, 61, 563, 65, 566, 71, 588, 74, 593,
    81, 614, 81, 646, 90, 674, 80, 685, 80, 689, 83, 684, 84, 688, 87, 690, 84, 695, 87, 717, 83, 727, 109, 718, 133,
    704, 122, 695, 102, 692, 108, 708, 131, 714, 148, 731, 178, 739, 186, 735, 188, 738, 200, 754, 211, 760, 225, 763,
    257, 778, 267, 791, 302, 794, 308, 796, 303, 801, 310, 814, 315, 844, 346, 844, 351, 833, 358, 842, 357, 857, 372,
    866, 373, 878, 367, 889, 369, 900, 363, 938, 358, 947, 352, 954, 354, 952, 372, 956, 373, 949, 374, 948, 387, 908,
    455, 882, 483, 849, 506, 817, 544, 802, 554, 787, 582, 781, 602, 791, 615, 788, 622, 788, 635, 794, 656, 806, 666,
    804, 697, 809, 723, 796, 746, 760, 764, 748, 778, 725, 792, 724, 802, 732, 818, 733, 828, 735, 824, 736, 827, 734,
    853, 728, 859, 698, 873, 695, 878, 698, 882, 700, 879, 699, 890, 692, 913, 678, 925, 659, 952, 629, 976, 612, 985,
    601, 985, 598, 990, 556, 989, 521, 1000, 504, 994, 503, 990, 499, 994, 498, 992, 499, 985, 491, 973, 497, 968,
    496, 958, 475, 920, 456, 897, 451, 883, 444, 853, 444, 829, 406, 767, 406, 737, 417, 704, 433, 686, 435, 671, 423,
    643, 429, 634, 413, 603, 417, 601, 410, 588, 378, 552, 382, 553, 377, 551, 372, 544, 364, 526, 367, 527, 372, 523,
    373, 513, 374, 515, 380, 515, 372, 510, 377, 509, 373, 502, 379, 491, 381, 475, 377, 462, 368, 461, 367, 454, 362,
    455, 358, 450, 358, 455, 347, 454, 343, 457, 343, 454, 340, 457, 327, 458, 321, 453, 318, 443, 310, 434, 292, 427,
    261, 432, 256, 437, 247, 438, 215, 452, 198, 447, 199, 443, 197, 447, 173, 446, 139, 457, 129, 454, 80, 419, 64,
    413, 70, 412, 59, 401, 64, 398, 60, 399, 53, 381, 30, 362, 29, 358, 34, 357, 28, 354, 32, 352, 20, 354, 18, 348,
    11, 346, 10, 333, 12, 331, 16, 334, 19, 332, 15, 333, 8, 318, 0, 313, 13, 300, 20, 274, 20, 261, 14, 249, 18, 237,
    9, 225, 6, 229, 8, 214, 16, 205, 23, 187, 36, 175, 43, 155, 55, 147, 64, 131, 83, 125, 102, 110, 109, 100, 107,
    82, 115, 66, 125, 57, 147, 47, 161, 22, 170, 20, 170, 24, 179, 30, 202, 27, 204, 31, 217, 31, 261, 11, 296, 6,
    317, 10, 333, 4, 353, 7, 377, 0,
];
const MADAGASCAR = [
    926, 685, 935, 699, 943, 731, 939, 739, 935, 732, 932, 733, 934, 746, 929, 757, 928, 772, 902, 849, 895, 864, 870,
    872, 854, 864, 849, 855, 849, 844, 843, 828, 844, 820, 859, 794, 859, 787, 852, 761, 859, 749, 859, 743, 883, 736,
    886, 738, 887, 733, 894, 729, 896, 732, 900, 722, 901, 722, 901, 726, 907, 720, 907, 708, 909, 706, 912, 708, 920,
    702, 921, 696, 920, 691, 926, 685,
];
/** On its own map, which is also 1000 tall. */
const LESOTHO = [
    664, 0, 705, 51, 761, 94, 802, 145, 897, 221, 949, 247, 987, 334, 969, 417, 946, 478, 882, 543, 863, 649, 780,
    707, 668, 751, 566, 760, 533, 794, 459, 907, 454, 943, 424, 995, 408, 1000, 296, 979, 259, 951, 186, 865, 142,
    842, 126, 808, 128, 765, 33, 611, 0, 525, 2, 507, 102, 455, 201, 318, 289, 174, 383, 142, 436, 96, 498, 58, 599,
    17, 664, 0,
];

export const AFRICA = { width: 956, height: 1000, outlines: [MAINLAND, MADAGASCAR] };

/** Lesotho in its true place on the map of Africa. */
const PLACE = { x: 634, y: 927, height: 29 };
const SCALE = PLACE.height / 1000;
export const LESOTHO_ON_MAP = LESOTHO.map((value, i) =>
  i % 2 ? PLACE.y + (value - 500) * SCALE : PLACE.x + (value - 493) * SCALE,
);

/** How long the outline takes when nothing hurries it. */
export const OUTLINE_SECONDS = 3.4;
/** The most it takes to finish once the gallery is ready. */
export const FINISH_SECONDS = 0.9;
const LESOTHO_SECONDS = 0.45;
/** Shading slows as it fills, so there is always a little more to do. */
const SHADING_SECONDS = 9;

const share = (v: number) => Math.min(1, Math.max(0, v));

export type Drawn = {
  /** Of the outline, 0 to 1. */
  outline: number;
  shading: number;
  lesotho: number;
};

/**
 * What has been drawn `seconds` after starting. It keeps its own pace rather than follow the download, which comes in
 * jumps. `readyAt` is when the gallery was ready, or null while it is still on its way.
 */
export function drawnAt(seconds: number, readyAt: number | null): Drawn {
  const outline = share(seconds / OUTLINE_SECONDS);
  const shaded = (s: number) => 1 - Math.exp(-Math.max(0, s - OUTLINE_SECONDS) / SHADING_SECONDS);
  if (readyAt === null || seconds < readyAt) return { outline, shading: shaded(seconds), lesotho: 0 };
  const left = 1 - share(readyAt / OUTLINE_SECONDS);
  // Never slower than it was going, so the pen only ever speeds up.
  const finish = Math.min(FINISH_SECONDS, left * OUTLINE_SECONDS);
  const since = seconds - readyAt;
  return {
    outline: finish ? 1 - left * (1 - share(since / finish)) : 1,
    shading: shaded(readyAt),
    lesotho: share((since - finish) / LESOTHO_SECONDS),
  };
}
