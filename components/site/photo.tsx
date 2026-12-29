"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

/** An uploaded photo at the size it's shown. If it can't be resized, the original is shown instead. */
export function Photo({ alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  return <Image {...props} alt={alt} unoptimized={failed} onError={() => setFailed(true)} />;
}
