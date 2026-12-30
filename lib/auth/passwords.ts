import { compare } from "bcryptjs";
import { hashPassword, verifyPassword as verifyNew } from "better-auth/crypto";

export { hashPassword };

/** Passwords chosen while Supabase kept the accounts are bcrypt hashes, which start with $2. */
export const verifyPassword = ({ hash, password }: { hash: string; password: string }): Promise<boolean> =>
  hash.startsWith("$2") ? compare(password, hash) : verifyNew({ hash, password });
