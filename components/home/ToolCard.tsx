"use client";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CATEGORIES, type Tool } from "@/lib/tools";
import { favorites, toggleFavorite } from "@/lib/store";
import { toast } from "@/lib/toast";

export function FavButton({ slug, name, className = "fav" }: { slug: string; name: string; className?: string }) {
  const favs = favorites.use();
  const on = favs.includes(slug);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(slug);
        toast(on ? "Removed from favorites" : "Added to favorites");
      }}
    >
      <Icon name="star1" />
    </button>
  );
}

export function ToolCard({ tool, eager }: { tool: Tool; eager?: boolean }) {
  const c = CATEGORIES[tool.category];
  return (
    <article className="card">
      <Link href={`/${tool.slug}`} className="card-link" aria-label={tool.name} />
      <div className="card-h">
        <span className="chip-ic" style={{ ["--c" as string]: c.color }}>
          <Icon name={c.icon} />
        </span>
        <div>
          <h3>{tool.name}</h3>
          <p>{c.name}</p>
        </div>
        <FavButton slug={tool.slug} name={tool.name} />
      </div>
      <div className="pv">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/illustrations/${tool.slug}.webp`} alt="" width={340} height={264} loading={eager ? "eager" : "lazy"} decoding="async" />
      </div>
      <div className="cb">
        <p className="d">{tool.description}</p>
        <div className="chips">
          {tool.tags.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="meta">
          <Icon name="document" />
          {tool.meta}
        </div>
      </div>
    </article>
  );
}
