import { createAuthClient } from "better-auth/client";
import { emailOTPClient } from "better-auth/client/plugins";

/** Sign-in, from the browser. */
export const authClient = createAuthClient({ plugins: [emailOTPClient()] });
