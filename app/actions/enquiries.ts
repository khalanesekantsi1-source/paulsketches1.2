"use server";

import { headers } from "next/headers";
import * as enquiries from "@/lib/enquiries";
import { limiter, visitorOf } from "@/lib/limit";
import { attempt, refused } from "@/lib/result";

const mayAsk = limiter(5, 10 * 60_000);
/** Each one sends an email, and there are only so many of those in a day. */
const mayAskToday = limiter(20, 24 * 60 * 60_000);

/** For visitors, who don't sign in. */
export const sendEnquiry = async (input: enquiries.EnquiryInput) =>
  attempt(async () => {
    const visitor = visitorOf(await headers());
    if (visitor && !mayAsk(visitor)) return refused("You’ve sent several enquiries. Please wait a few minutes.");
    if (visitor && !mayAskToday(visitor)) return refused("You’ve sent many enquiries today. Please try again tomorrow.");
    return enquiries.sendEnquiry(input);
  });
