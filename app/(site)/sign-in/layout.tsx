import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Sign in");

export default function SignInLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
