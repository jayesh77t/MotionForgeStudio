import type { Metadata } from "next";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy policy — MotionForge Studio",
  description: "How MotionForge Studio handles your media, account data and cloud projects.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-base">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">Legal</p>
        <h1 className="mt-2 font-geist text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Privacy policy</h1>
        <p className="mt-2 text-xs text-muted">Last updated: {new Date().getFullYear()}</p>

        <div className="mt-8 flex flex-col gap-7 text-sm leading-relaxed text-muted">
          <section>
            <h2 className="text-base font-semibold text-ink">Summary</h2>
            <p className="mt-2">
              MotionForge Studio is designed to keep your media private. Images and videos that you upload stay in your browser. They are stored locally with IndexedDB and are never sent to our servers. When you sign in, only project settings and metadata are stored in the cloud.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">What stays on your device</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Uploaded images, videos, logos and background images, stored in this browser via IndexedDB.</li>
              <li>Local copies of your projects and their autosaves.</li>
              <li>Template thumbnails and favorites stored in local storage.</li>
              <li>Exported video files, which are downloaded directly from your browser to your device.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">What is stored in the cloud (only with sign-in)</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Your Google account basics: name, email address and profile picture URL.</li>
              <li>Project records: name, template, aspect ratio, duration, frame rate, animation settings, text and logo layer settings, folder, favorite flag and a rendered thumbnail.</li>
              <li>Media references: the local identifiers, file names and kinds of the media used in a project. The media files themselves are not uploaded.</li>
              <li>Export history: project name, format, resolution, frame rate, duration and status.</li>
              <li>Template favorites and your editor preference defaults.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">How we use it</h2>
            <p className="mt-2">
              We use this data only to provide the service: to sync your projects between devices, show your dashboard, keep your export history and let you manage your account. We do not sell your data. We do not show ads.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">Your choices</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>You can use the editor, preview and export without signing in.</li>
              <li>You can delete individual projects from your dashboard at any time.</li>
              <li>You can delete your account in Account settings. This removes your profile, cloud projects, favorites and export history from the server.</li>
              <li>You can clear all local data by clearing site data in your browser settings.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">Third parties</h2>
            <p className="mt-2">
              Google sign-in is provided by Google. Fonts are served by the application. The app can be hosted on a cloud platform, and the database is hosted by MongoDB Atlas. These providers process data on our behalf to run the service.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">Contact</h2>
            <p className="mt-2">For privacy questions, contact the operator of this deployment. If you run your own copy, update this page with your contact details.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
