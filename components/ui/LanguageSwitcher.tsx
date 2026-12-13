"use client";

import { useEffect, useRef, useState } from "react";
import { Globe2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { locales, localeNames, type Locale } from "@/i18n/routing";

export default function LanguageSwitcher() {
  const t = useTranslations("languageSwitcher");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function switchTo(next: Locale) {
    setOpen(false);
    router.replace(
      // @ts-expect-error -- pathname is dynamic across routes here
      { pathname, params },
      { locale: next },
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={t("label")}
        onClick={() => setOpen((v) => !v)}
        className="btn-outline btn !py-2.5 !px-3.5 !text-[13px] inline-flex items-center gap-1.5"
      >
        <Globe2 size={15} /> {localeNames[locale as Locale]}
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-2 min-w-[150px] rounded-xl border p-1.5 shadow-xl z-50"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          {locales.map((l) => (
            <button
              key={l}
              type="button"
              role="option"
              aria-selected={l === locale}
              onClick={() => switchTo(l)}
              className="block w-full text-start rounded-lg px-3 py-2 text-[13.5px] transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              style={l === locale ? { background: "var(--surface-2)" } : undefined}
            >
              {localeNames[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
