/** Phones have little memory to spare and small screens, so they get smaller pictures. */
export const onPhone = () => matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
