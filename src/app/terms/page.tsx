import type { Metadata } from "next";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

export const metadata: Metadata = {
  title: "Terms of service — MotionForge Studio",
  description: "The terms that apply when you use MotionForge Studio.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-base">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">Legal</p>
        <h1 className="mt-2 font-geist text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Terms of service</h1>
        <p className="mt-2 text-xs text-muted">Last updated: {new Date().getFullYear()}</p>

        <div className="mt-8 flex flex-col gap-7 text-sm leading-relaxed text-muted">
          <section>
            <h2 className="text-base font-semibold text-ink">1. Acceptance</h2>
            <p className="mt-2">By using MotionForge Studio, you agree to these terms. If you do not agree, do not use the service.</p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">2. Your content</h2>
            <p className="mt-2">
              You keep all rights to the images, videos, logos, text and projects that you create or upload. You are responsible for having the rights to use the media you add. You give us only the limited permission needed to store and process your project settings, as described in the privacy policy.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">3. Acceptable use</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Do not use the service to create or share content that is illegal or that infringes the rights of others.</li>
              <li>Do not try to break, overload or gain unauthorised access to the service or other users&apos; accounts.</li>
              <li>Do not use automated tools to create accounts or abuse the cloud storage.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">4. Service availability</h2>
            <p className="mt-2">
              The editor runs in your browser and works without an account. Cloud features depend on third-party infrastructure and may be unavailable at times. Exports depend on your browser and device capabilities. Keep your own copies of any important output.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">5. No warranty</h2>
            <p className="mt-2">
              The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind. We do not guarantee that the service will be uninterrupted, error-free or suitable for a particular purpose.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">6. Limitation of liability</h2>
            <p className="mt-2">
              To the extent permitted by law, we are not liable for indirect or consequential losses, loss of data or loss of profits that result from the use of the service. Local projects and media can be lost if you clear your browser data, so export and keep backups of important work.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">7. Changes and termination</h2>
            <p className="mt-2">
              We may change or stop parts of the service and may update these terms. You can stop using the service at any time and delete your account in Account settings.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-ink">8. Contact</h2>
            <p className="mt-2">For questions about these terms, contact the operator of this deployment.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
