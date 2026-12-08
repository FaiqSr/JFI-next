import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function ModuleHeader({
  title,
  description,
  badge,
  actions,
}: {
  icon?: LucideIcon;
  iconNode?: ReactNode;
  title: string;
  description?: string;
  eyebrow?: string;
  badge?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-medium leading-tight tracking-[-0.02em] text-neutral-900">
            {title}
          </h1>
          {badge ? <span className="stamp-tag">{badge}</span> : null}
        </div>
        {description ? (
          <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-neutral-500">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
