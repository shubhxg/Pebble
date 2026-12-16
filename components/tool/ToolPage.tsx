import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { FavButton } from "@/components/home/ToolCard";
import { CATEGORIES, relatedTools, toolBySlug } from "@/lib/tools";
import { site } from "@/site.config";
import { TabTracker } from "./TabTracker";

export function toolMetadata(slug: string): Metadata {
  const t = toolBySlug(slug)!;
  return {
    title: t.seoTitle,
    description: t.seoDescription,
    keywords: [t.name, ...t.keywords],
    alternates: { canonical: `/${slug}` },
    openGraph: { title: `${t.seoTitle} · Pebble`, description: t.seoDescription, url: `/${slug}`, images: ["/og.png"] },
  };
}

export function ToolPage({ slug, children }: { slug: string; children: ReactNode }) {
  const t = toolBySlug(slug)!;
  const c = CATEGORIES[t.category];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${t.name} · Pebble`,
    description: t.seoDescription,
    url: `${site.url.replace(/\/$/, "")}/${slug}`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires a modern web browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return (
    <>
      <TabTracker slug={slug} />
      <nav className="crumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <Icon name="arrow-right2" />
        <Link href={`/?c=${t.category}`}>{c.name}</Link>
        <Icon name="arrow-right2" />
        <span aria-current="page">{t.name}</span>
      </nav>
      <div className="thead">
        <span className="tchip" style={{ ["--c" as string]: c.color }}>
          <Icon name={t.icon} />
        </span>
        <div className="tt">
          <h1>{t.name}</h1>
          <p>{t.description}</p>
        </div>
        <span className="local">
          <i />
          Runs on this device
        </span>
        <FavButton slug={slug} name={t.name} />
      </div>
      {children}
      <section className="blk" aria-labelledby="how-h">
        <h2 id="how-h">How it works</h2>
        <ol className="how">
          {t.how.map(([title, text], i) => (
            <li key={title}>
              <b>
                <span>{i + 1}</span>
                {title}
              </b>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="blk" aria-labelledby="more-h">
        <h2 id="more-h">More tools</h2>
        <div className="rel">
          {relatedTools(slug).map((r) => (
            <Link key={r.slug} href={`/${r.slug}`}>
              <span className="rel-art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/illustrations/${r.slug}.webp`} alt="" width={340} height={264} loading="lazy" decoding="async" />
              </span>
              <span>
                <b>{r.name}</b>
                <small>{r.description}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
