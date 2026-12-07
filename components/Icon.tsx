import type { IconName } from "@/lib/icon-names";

export function Icon({ name, className = "i", label }: { name: IconName; className?: string; label?: string }) {
  return (
    <svg className={className} aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
}
