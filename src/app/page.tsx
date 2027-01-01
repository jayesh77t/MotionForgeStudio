"use client";

import * as React from "react";
import Link from "next/link";
import "./landing.css";
import {
  ArrowUpRight,
  Clapperboard,
  Download,
  Film,
  Globe,
  Layers,
  Mail,
  Menu,
  MousePointerClick,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrendingUp,
  Type,
  Upload,
  X,
} from "lucide-react";
import { TEMPLATE_CATEGORIES, TEMPLATES } from "@/engine/templates";
import { LivePreview } from "@/components/templates/LivePreview";
import { LogoMark } from "@/components/ui/Logo";
import { isLoaderShowing } from "@/components/site/SiteLoader";
import { getLenis } from "@/lib/smoothScroll";

const HERO_TEMPLATE = "showcase-stream";

const SERVICES = [
  { icon: Layers, title: "74 templates", text: "Nine families of motion. Every template has its own 3D scene and live controls." },
  { icon: Type, title: "Text and logos", text: "Headlines, captions and logos with fonts, colours, shadows and backgrounds." },
  { icon: SlidersHorizontal, title: "Card padding", text: "Set card padding, ratio, shadows and glass edges on every template." },
  { icon: Film, title: "Real export", text: "Render frames to MP4 or WebM in the browser. Up to 4K and 8K." },
  { icon: ShieldCheck, title: "Private by design", text: "Your media stays on your device. Nothing is uploaded to a server." },
  { icon: Upload, title: "Drop your media", text: "Add images or video in one click. Files live in your browser storage." },
];

const WORKS_TOP = [
  { id: "showcase-stream", tag: "3D & Motion", img: "/samples/sample-01.jpg" },
  { id: "grid-dive", tag: "Multiscene", img: "/samples/sample-02.jpg" },
  { id: "card-tilt", tag: "Web & Motion", img: "/samples/sample-03.jpg" },
];
const WORKS_BOTTOM = [
  { id: "fan-shuffle", tag: "Multiscene", img: "/samples/sample-07.jpg" },
  { id: "mosaic-marquee", tag: "Multiscene", img: "/samples/sample-08.jpg" },
];
const WORKS_THIRD = [
  { id: "card-orbit-3d", tag: "Carousel", img: "/samples/sample-04.jpg" },
  { id: "cascade-fan", tag: "Multiscene", img: "/samples/sample-05.jpg" },
  { id: "ticker-loop", tag: "Grid", img: "/samples/sample-06.jpg" },
];

const QUOTES = [
  {
    name: "Maya R.",
    role: "Motion designer",
    text: "I dropped in my stills and had a finished loop in minutes. The templates feel like real 3D scenes, not stiff presets.",
    tag: "Editor",
    v: "v1",
  },
  {
    name: "Daniel K.",
    role: "Social media lead",
    text: "Card padding and timing controls are easy to use. The export is sharp and the file was ready right in the browser.",
    tag: "Export",
    v: "v2",
  },
  {
    name: "Priya S.",
    role: "Product marketer",
    text: "No timeline software and no uploads. My client work never left my laptop, and the result still looked premium.",
    tag: "Privacy",
    v: "v3",
  },
  {
    name: "Tom A.",
    role: "Agency founder",
    text: "We build reels for every launch now. The template library covers carousels, grids and 3D cards with one click.",
    tag: "Library",
    v: "v4",
  },
  {
    name: "Elena V.",
    role: "Creative director",
    text: "The live preview matches the export. That made it simple to tune the motion without guessing what the final would look like.",
    tag: "Preview",
    v: "v1",
  },
];

const KPI = [
  { value: 74, suffix: "", label: "templates", text: "motion templates across 9 families, each with its own 3D scene.", icon: Layers },
  { value: 9, suffix: "", label: "categories", text: "grids, orbits, carousels, wipes, stacks and more.", icon: Sparkles },
  { value: 8, suffix: "K", label: "export size", text: "render MP4 or WebM files up to 4K and 8K right in the browser.", icon: Download },
  { value: 0, suffix: "", label: "uploads", text: "your media stays on your device, never sent to a server.", icon: ShieldCheck },
];

function tplName(id: string): string {
  return TEMPLATES.find((t) => t.id === id)?.name ?? "Template";
}

/** CSS custom property for stagger delays. */
const v = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** Splits text into words that rise in one by one. Use \n for a line break. */
function Words({ text, start = 0 }: { text: string; start?: number }) {
  let n = start;
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, li) => {
        const words = line.split(" ");
        return (
          <React.Fragment key={li}>
            <span className="dw-line">
              {words.map((w, wi) => (
                <React.Fragment key={`${w}-${wi}`}>
                  <span className="dw-word" style={v(n++)}>
                    <span>{w}</span>
                  </span>
                  {wi < words.length - 1 ? " " : null}
                </React.Fragment>
              ))}
            </span>
            {li < lines.length - 1 ? <br /> : null}
          </React.Fragment>
        );
      })}
    </>
  );
}

/** Counts up from 0 when the number scrolls into view. */
function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = React.useRef<HTMLSpanElement | null>(null);
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(value);
      return;
    }
    let raf = 0;
    let started = false;
    const run = () => {
      const t0 = performance.now();
      const dur = 1500;
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        setN(Math.round(value * e));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && !started) {
            started = true;
            run();
            io.disconnect();
          }
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <span ref={ref}>
      {n}
      {suffix}
    </span>
  );
}

function Nav() {
  const [open, setOpen] = React.useState(false);
  const links = [
    { href: "/", label: "Home" },
    { href: "/templates", label: "Templates" },
    { href: "/editor", label: "Editor" },
    { href: "/dashboard", label: "Dashboard" },
  ];
  return (
    <>
      <div className="dw-nav-wrap">
        <nav className="dw-nav" aria-label="Main">
          <Link href="/" className="dw-brand">
            <LogoMark className="dw-brand-mark" />
            MotionForge
          </Link>
          <div className="dw-nav-links">
            {links.map((l, i) => (
              <Link key={l.href} href={l.href} style={v(i)}>
                {l.label}
              </Link>
            ))}
          </div>
          <div className="dw-nav-right">
            <Link href="/editor" className="dw-pill">
              <span className="dw-roll">
                <span>Get In Touch</span>
                <span>Get In Touch</span>
              </span>
              <span className="dw-pill-circle">
                <ArrowUpRight />
              </span>
            </Link>
          </div>
          <button type="button" className="dw-nav-burger" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>
      </div>
      {open ? (
        <div className="dw-mobile-menu">
          {links.map((l, i) => (
            <Link key={l.href} href={l.href} className="dw-mobile-link" style={v(i)} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <Link href="/editor" className="dw-pill-white dw-pill" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(false)}>
            Open the editor
            <span className="dw-pill-circle">
              <ArrowUpRight />
            </span>
          </Link>
        </div>
      ) : null}
    </>
  );
}

function WorkCard({
  item,
  shape,
  index = 0,
}: {
  item: { id: string; tag: string; img: string };
  shape: "square" | "wide" | "portrait";
  index?: number;
}) {
  const name = tplName(item.id);
  return (
    <Link href={`/editor?template=${encodeURIComponent(item.id)}`} className={`dw-work-card dw-reveal ${shape}`} style={v(index)}>
      <div className="dw-work-live">
        <LivePreview templateId={item.id} />
      </div>
      <span className="dw-work-border" />
      <span className="dw-glass-tag">{item.tag}</span>
      <span className="dw-work-bar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.img} alt="" className="dw-work-bar-logo" />
        <span className="dw-work-bar-name">{name}</span>
        <span className="dw-work-bar-tag">{item.id}</span>
      </span>
    </Link>
  );
}

export default function LandingPage() {
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = Array.from(root.querySelectorAll<HTMLElement>(".dw-reveal"));
    if (reduce) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }

    // GSAP ScrollTrigger on the app-wide Lenis smooth scroll.
    let dead = false;
    let ctx: { revert: () => void } | null = null;
    void (async () => {
      const [gsapMod, stMod] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        getLenis(),
      ]);
      if (dead) return;
      const gsap = gsapMod.gsap ?? gsapMod.default;
      const ScrollTrigger = stMod.ScrollTrigger ?? stMod.default;
      gsap.registerPlugin(ScrollTrigger);

      ctx = gsap.context(() => {
        // Each block fades and rises in with a small stagger when it enters the viewport.
        // Start high in the viewport and use Lenis' own scroll position so blocks never show late.
        const show = (el: HTMLElement, order: number, instant: boolean) => {
          gsap.to(el, {
            opacity: 1,
            y: 0,
            duration: instant ? 0 : 0.5,
            ease: "power2.out",
            delay: instant ? 0 : order * 0.03,
            overwrite: true,
            onComplete: () => el.classList.add("is-in"),
          });
        };
        els.forEach((el) => {
          const order = Math.min(Number(el.style.getPropertyValue("--i") || 0) || 0, 6);
          el.style.translate = "none";
          gsap.set(el, { opacity: 0, y: 24 });
          // Blocks already on screen when the page starts show right away.
          if (el.getBoundingClientRect().top < window.innerHeight) {
            show(el, 0, true);
            return;
          }
          ScrollTrigger.create({
            trigger: el,
            start: "top 105%",
            once: true,
            onEnter: () => show(el, order, false),
          });
        });

        // Flower words drift at two speeds while the section moves through the viewport.
        const flower = root.querySelector<HTMLElement>(".dw-flower");
        if (flower) {
          gsap.utils.toArray<HTMLElement>(flower.querySelectorAll(".dw-flower-word")).forEach((el, i) => {
            const dir = i % 2 === 0 ? 1 : -1;
            gsap.fromTo(
              el,
              { y: 28 * dir },
              {
                y: -28 * dir,
                ease: "none",
                scrollTrigger: { trigger: flower, start: "top bottom", end: "bottom top", scrub: 0.1 },
              },
            );
          });
        }

        // Large visuals move slower than the page: a light scrub parallax.
        const visuals = root.querySelectorAll<HTMLElement>(
          ".dw-work-card .dw-work-live, .dw-panel-screen .dw-card-img, .dw-globe-visual .dw-card-img, .dw-card-showcase .dw-card-img",
        );
        visuals.forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -5, scale: 1.08 },
            {
              yPercent: 5,
              scale: 1.08,
              ease: "none",
              scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: 0.1 },
            },
          );
        });
      }, root);
      requestAnimationFrame(() => ScrollTrigger.refresh());
      window.addEventListener("load", () => { if (!dead) ScrollTrigger.refresh(); }, { once: true });
    })();

    // Start hero/nav/logo animations. With no loader (repeat visit or tab switch) the hero shows right away.
    const loaderOn = isLoaderShowing();
    let readyTimer = 0;
    const markReady = () => root.classList.add("is-ready");
    const scheduleReady = () => {
      readyTimer = window.setTimeout(markReady, 40);
    };
    if (!loaderOn || document.readyState === "complete") scheduleReady();
    else window.addEventListener("load", scheduleReady, { once: true });
    const fallback = window.setTimeout(markReady, loaderOn ? 1500 : 350);
    return () => {
      dead = true;
      ctx?.revert();
      window.removeEventListener("load", scheduleReady);
      clearTimeout(readyTimer);
      clearTimeout(fallback);
    };
  }, []);

  return (
    <div ref={rootRef} className="dw">
      <div className="dw-bg" aria-hidden>
        <div className="dw-bg-grid" />
        <div className="dw-bg-beams" />
        <div className="dw-bg-glow" />
      </div>

      <Nav />

      <div className="dw-inner">
        {/* ---------------- Hero ---------------- */}
        <section className="dw-hero">
          <div className="dw-textbox">
            <h1 className="dw-subheadline dw-split">
              <Words text={"Premium Motion That\nMakes Your Stills Come Alive"} />
            </h1>
            <Link href="/editor" className="dw-hero-pill dw-cta">
              <span className="dw-cta-arrow" aria-hidden>
                <span className="dw-cta-chevrons" />
                <span className="dw-cta-chevrons dw-cta-chevrons-more" />
              </span>
              <span className="dw-cta-text">Open the editor</span>
            </Link>
          </div>

          <div className="dw-bento-grid">
            <div className="dw-bento-col">
              <div className="dw-card dw-card-showcase" style={v(0)}>
                <div className="dw-card-img">
                  <LivePreview templateId="fan-shuffle" />
                </div>
              </div>
              <div className="dw-card dw-card-stat" style={v(1)}>
                <span className="dw-small dw-grey">Template library</span>
                <b>
                  <Counter value={74} />
                </b>
                <span className="dw-small dw-grey">templates · 9 families</span>
              </div>
            </div>

            <div className="dw-card dw-card-main" style={v(2)}>
              <div className="dw-card-bar" style={{ top: 0, bottom: "auto", background: "none", justifyContent: "space-between" }}>
                <span className="dw-small" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span className="dw-dot-live" /> Live preview
                </span>
                <span className="dw-small dw-grey">{tplName(HERO_TEMPLATE)}</span>
              </div>
              <div className="dw-live">
                <LivePreview templateId={HERO_TEMPLATE} />
              </div>
              <div className="dw-card-main-overlay">
                <span className="dw-small-sub">Made in the browser</span>
                <span className="dw-small dw-grey">Pick a template, add media, export MP4.</span>
              </div>
            </div>

            <div className="dw-bento-col">
              <Link href="/editor" className="dw-card dw-card-cta" style={v(3)}>
                <span className="dw-card-cta-head">
                  <span className="dw-small-sub">Start creating free</span>
                  <span className="dw-card-cta-note">No sign-up. No watermark. Export in your browser.</span>
                </span>
                <span className="dw-card-cta-stack" aria-hidden="true">
                  {["fan-shuffle", "cascade-fan", "ticker-loop"].map((id) => (
                    <span key={id} className="dw-card-cta-tile">
                      <LivePreview templateId={id} />
                    </span>
                  ))}
                </span>
                <span className="dw-card-cta-arrow">
                  <ArrowUpRight />
                </span>
              </Link>
              <div className="dw-card dw-card-client" style={v(4)}>
                <div className="dw-card-img">
                  <LivePreview templateId="card-tilt" />
                </div>
                <div className="dw-card-bar">
                  <span className="dw-bar-dot" />
                  <span>Card Tilt</span>
                  <Star className="dw-bar-badge" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Services ---------------- */}
        <div className="dw-gap" />
        <section className="dw-section">
          <div className="dw-textbox dw-reveal">
            <span className="dw-label">
              <Sparkles /> Our Services
            </span>
            <div className="dw-titlebox">
              <h2 className="dw-subheadline dw-split">
                <Words text="Your Digital Powerhouse" />
              </h2>
            </div>
            <Link href="/templates" className="dw-pill-white dw-pill" style={{ alignSelf: "flex-start", marginTop: 4 }}>
              Browse templates
              <span className="dw-pill-circle">
                <ArrowUpRight />
              </span>
            </Link>
          </div>

          <div className="dw-panel dw-reveal">
            <div className="dw-panel-fade top" />
            <div className="dw-panel-screen">
              <div className="dw-card-img">
                <LivePreview templateId="card-orbit-3d" />
              </div>
            </div>
            <div className="dw-panel-grid">
              {SERVICES.slice(0, 6).map((s, i) => {
                const Icon = s.icon;
                return (
                  <div key={s.title} className="dw-service-card dw-reveal" style={v(i)}>
                    <span className="dw-service-icon">
                      <Icon />
                    </span>
                    <span className="dw-small-sub">{s.title}</span>
                    <span className="dw-small dw-grey">{s.text}</span>
                  </div>
                );
              })}
            </div>
            <div className="dw-panel-fade bottom" />
          </div>
        </section>

        <div className="dw-gap" />

        {/* ---------------- Portfolio ---------------- */}
        <section className="dw-section" style={{ paddingBottom: "4vh" }}>
          <div className="dw-works-head dw-reveal">
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <span className="dw-label">
                <Clapperboard /> Portfolio
              </span>
              <div className="dw-titlebox">
                <h2 className="dw-subheadline dw-split">
                  <Words text="Our Featured Templates" />
                </h2>
              </div>
            </div>
            <Link href="/templates" className="dw-link-btn">
              <span className="dw-roll">
                <span>See All Work</span>
                <span>See All Work</span>
              </span>
              <span className="dw-pill-circle">
                <ArrowUpRight />
              </span>
            </Link>
          </div>

          <div className="dw-works">
            <div className="dw-works-row top">
              {WORKS_TOP.map((w, i) => (
                <WorkCard key={w.id + w.tag} item={w} shape="square" index={i} />
              ))}
            </div>
            <div className="dw-works-row bottom" style={{ marginTop: "0.75vw" }}>
              {WORKS_BOTTOM.map((w, i) => (
                <WorkCard key={w.id + w.tag} item={w} shape="wide" index={i} />
              ))}
            </div>
            <div className="dw-works-row third" style={{ marginTop: "0.75vw" }}>
              {WORKS_THIRD.map((w, i) => (
                <WorkCard key={w.id + w.tag} item={w} shape={w.id === "cascade-fan" ? "portrait" : "wide"} index={i} />
              ))}
            </div>
          </div>
        </section>

        <div className="dw-gap" />

        {/* ---------------- Testimonials ---------------- */}
        <section className="dw-section">
          <div className="dw-textbox dw-reveal" style={{ marginBottom: "4vh" }}>
            <span className="dw-label">
              <Star /> Testimonials
            </span>
            <div className="dw-titlebox">
              <h2 className="dw-subheadline dw-split">
                <Words text="What Our Clients Say" />
              </h2>
            </div>
          </div>
          <div className="dw-quotes dw-reveal">
            <div className="dw-quotes-track">
            {[...QUOTES, ...QUOTES].map((q, qi) => (
              <article key={q.name + qi} className={`dw-quote ${q.v}`} aria-hidden={qi >= QUOTES.length ? true : undefined}>
                <p className="dw-quote-text">“{q.text}”</p>
                <div className="dw-quote-bottom">
                  <span className={`dw-avatar ${q.v}`}>
                    <span>{q.name.slice(0, 1)}</span>
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <span className="dw-quote-name">{q.name}</span>
                    <span className="dw-quote-role">{q.role}</span>
                  </span>
                  <span className="dw-quote-tag">
                    <Play /> {q.tag}
                  </span>
                </div>
              </article>
            ))}
            </div>
          </div>
        </section>

        <div className="dw-gap" />

        {/* ---------------- KPI ---------------- */}
        <section className="dw-section">
          <div className="dw-textbox dw-reveal" style={{ marginBottom: "4vh" }}>
            <span className="dw-label">
              <TrendingUp /> Key Performance Indicators
            </span>
            <div className="dw-titlebox">
              <h2 className="dw-subheadline dw-split">
                <Words text={"Numbers That Just\nMake Sense"} />
              </h2>
            </div>
          </div>
          <div className="dw-kpi-row">
            {KPI.map((k, i) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="dw-kpi-card dw-reveal" style={v(i)}>
                  <div className="dw-kpi-grid" />
                  <span className="dw-kpi-num">
                    <Counter value={k.value} suffix={k.suffix} />
                  </span>
                  <span className="dw-small-sub">{k.label}</span>
                  <span className="dw-desc">{k.text}</span>
                  <span className="dw-kpi-dot">
                    <Icon />
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------------- Flower text ---------------- */}
        <section className="dw-flower dw-reveal">
          <div className="dw-flower-inner">
            {["Grow", "Your", "Motion", "Presence,", "Let", "Your", "Vision", "Bloom"].map((word, i) => (
              <span key={`${word}-${i}`} className="dw-flower-word" style={v(i)}>
                <span>{word}</span>
              </span>
            )).reduce<React.ReactNode[]>((acc, node, i) => {
              acc.push(node);
              if (i === 0 || i >= 1) {
                const chips: Record<number, React.ReactNode> = {
                  1: (
                    <span key="chip-1" className="dw-flower-chip" style={v(9)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/samples/sample-09.jpg" alt="" loading="lazy" />
                    </span>
                  ),
                  2: (
                    <span key="chip-2" className="dw-flower-chip" style={v(10)}>
                      <Play />
                    </span>
                  ),
                  6: (
                    <span key="chip-3" className="dw-flower-chip" style={v(11)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/samples/sample-10.jpg" alt="" loading="lazy" />
                    </span>
                  ),
                  7: (
                    <span key="chip-4" className="dw-flower-chip" style={v(12)}>
                      <Sparkles />
                    </span>
                  ),
                };
                acc.push(<React.Fragment key={`after-${i}`}>{chips[i]}</React.Fragment>);
              }
              return acc;
            }, [])}
          </div>
        </section>

        {/* ---------------- Globe CTA ---------------- */}
        <section className="dw-globe">
          <div className="dw-globe-box dw-reveal">
            <div className="dw-globe-text">
              <span className="dw-label">
                <Globe /> Let&apos;s Work Together
              </span>
              <div className="dw-titlebox">
                <h2 className="dw-subheadline dw-split">
                  <Words text="Ready to Lead Your Industry?" />
                </h2>
              </div>
              <p className="dw-desc" style={{ maxWidth: "36ch" }}>
                Open the editor and start from a live template. No account needed to start. Sign in to keep your projects in the cloud.
              </p>
              <Link href="/editor" className="dw-globe-btn">
                <span className="dw-dot-live" />
                Open the Editor Today
                <span className="dw-pill-circle">
                  <ArrowUpRight />
                </span>
              </Link>
              <div className="dw-globe-profiles">
                <div className="dw-profile-stack">
                  <span className="dw-avatar v1">
                    <span>M</span>
                  </span>
                  <span className="dw-avatar v2">
                    <span>D</span>
                  </span>
                  <span className="dw-avatar v3">
                    <span>P</span>
                  </span>
                </div>
                <span className="dw-small dw-grey">Start free · No watermark</span>
              </div>
            </div>

            <div className="dw-globe-visual">
              <div className="dw-card-img">
                <LivePreview templateId="grid-dive" />
              </div>
            </div>
            <span className="dw-globe-fade top" />
            <span className="dw-globe-fade bottom" />
            <span className="dw-globe-fade left" />
            <span className="dw-globe-fade right" />
          </div>
        </section>

        {/* ---------------- Footer ---------------- */}
        <footer className="dw-footer dw-reveal">
          <div className="dw-footer-top">
            <div className="dw-footer-left">
              <Link href="/" className="dw-brand">
                <LogoMark className="dw-brand-mark" />
                MotionForge
              </Link>
              <p className="dw-desc">
                Harnessing cutting-edge motion technology to turn your stills into finished videos, right in your browser.
              </p>
              <div className="dw-footer-contact">
                <a href="mailto:freewatch077@gmail.com">freewatch077@gmail.com</a>
                <Link href="/editor">Open the editor</Link>
              </div>
            </div>

            <div className="dw-footer-cols">
              <div className="dw-footer-col">
                <h2>Company</h2>
                <ul>
                  <li>
                    <Link href="/">Home</Link>
                  </li>
                  <li>
                    <Link href="/templates">Templates</Link>
                  </li>
                  <li>
                    <Link href="/editor">Editor</Link>
                  </li>
                  <li>
                    <Link href="/dashboard">Dashboard</Link>
                  </li>
                </ul>
              </div>
              <div className="dw-footer-col">
                <h2>Library</h2>
                <ul>
                  {TEMPLATE_CATEGORIES.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <Link href="/templates">{c.name}</Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="dw-footer-col">
                <h2>Legal</h2>
                <ul>
                  <li>
                    <Link href="/terms">Terms of Service</Link>
                  </li>
                  <li>
                    <Link href="/privacy">Privacy Policy</Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="dw-footer-divider" />

          <div className="dw-footer-bottom">
            <p>© {new Date().getFullYear()} MotionForge Studio. All rights reserved.</p>
            <div className="dw-footer-socials">
              <Link href="/editor" aria-label="Live preview">
                <Play />
              </Link>
              <Link href="/templates" aria-label="Templates">
                <Layers />
              </Link>
              <Link href="/dashboard" aria-label="Dashboard">
                <MousePointerClick />
              </Link>
              <a href="mailto:freewatch077@gmail.com" aria-label="Email">
                <Mail />
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
