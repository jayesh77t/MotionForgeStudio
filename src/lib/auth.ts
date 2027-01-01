import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { connectDb } from "@/lib/mongodb";
import { User } from "@/models/User";

// Use the configured secret. In development only, fall back to a fixed local secret so that
// anonymous browsing and /api/auth/session work even before AUTH_SECRET is set.
const authSecret =
  process.env.AUTH_SECRET ||
  (process.env.NODE_ENV !== "production" ? "motionforge-local-dev-secret-not-for-production" : undefined);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: authSecret,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  pages: { signIn: "/auth/signin", error: "/auth/signin" },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.email || !account.providerAccountId) return false;
      try {
        await connectDb();
        await User.findOneAndUpdate(
          { googleId: account.providerAccountId },
          {
            $set: {
              name: (user.name ?? "").slice(0, 120),
              email: user.email.toLowerCase(),
              image: (user.image ?? "").slice(0, 2000),
            },
            $setOnInsert: {
              googleId: account.providerAccountId,
              preferences: {
                theme: "dark",
                defaultAspectRatio: "16:9",
                defaultFrameRate: 30,
                defaultResolution: "1080p",
                autosave: true,
              },
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
      } catch (err) {
        // Allow sign-in even if the database is temporarily down; cloud APIs will report it.
        console.error("[auth] Could not upsert user:", (err as Error).message);
      }
      return true;
    },
    async jwt({ token, account }) {
      if (account?.provider === "google" && account.providerAccountId) {
        try {
          await connectDb();
          const dbUser = await User.findOne({ googleId: account.providerAccountId }).select("_id").lean();
          if (dbUser && "_id" in dbUser) token.uid = String(dbUser._id);
        } catch (err) {
          console.error("[auth] Could not resolve user id:", (err as Error).message);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = typeof token.uid === "string" ? token.uid : "";
      }
      return session;
    },
  },
});
