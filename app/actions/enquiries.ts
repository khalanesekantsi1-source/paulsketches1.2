"use server";

import { headers } from "next/headers";
import * as enquiries from "@/lib/enquiries";
import { limiter } from "@/lib/limit";
import { attempt, refused } from "@/lib/result";

const mayAsk = limiter(5, 10 * 60_000);

/** For visitors, who don't sign in. */
export const sendEnquiry = async (input: enquiries.EnquiryInput) =>
  attempt(async () => {
    // Set by Cloudflare, which every visitor comes through. Without it there is nobody to tell apart.
    const visitor = (await headers()).get("cf-connecting-ip");
    if (visitor && !mayAsk(visitor)) return refused("You’ve sent several enquiries. Please wait a few minutes.");
    return enquiries.sendEnquiry(input);
  });
