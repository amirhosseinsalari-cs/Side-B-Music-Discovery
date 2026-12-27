import { createContext, useContext, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { persian } from "./fa";
import { persianGenerated } from "@mood/contracts";

export type Locale = "en" | "fa";
export function initialLocale(cookie?: string, languages = ""): Locale {
  if (cookie === "fa" || cookie === "en") return cookie;
  return /^fa(-|,|;|$)/i.test(languages) ? "fa" : "en";
}

const numbers = new Intl.NumberFormat("fa-IR", {
  useGrouping: false,
  maximumFractionDigits: 6,
});
export function translations(locale: Locale) {
  const fa = locale === "fa";
  function tr(key = "") {
    return fa && Object.hasOwn(persian, key)
      ? persian[key as keyof typeof persian]
      : key;
  }
  const num = (n: number) => (fa ? numbers.format(n) : String(n));
  const date = (value: string) =>
    new Date(value).toLocaleString(fa ? "fa-IR" : "en-US");
  const generated = (s: string) => (fa ? persianGenerated(s) : s);
  function changes(value = "") {
    if (!fa || !value) return value;
    const [fields, status] = value.split(" · ");
    const labels = fields.split(", ").map((field) => {
      const m =
        /^(Before|Energy change|energy|tempo|vocals|familiarity) (.+)$/.exec(
          field,
        );
      if (!m) return tr(field);
      return tr(m[1]) + " " + (Number.isFinite(+m[2]) ? num(+m[2]) : tr(m[2]));
    });
    return [labels.join("، "), tr(status)].filter(Boolean).join(" · ");
  }
  return { locale, fa, tr, num, date, generated, changes };
}
const locales = { en: translations("en"), fa: translations("fa") };
const Language = createContext({ ...locales.en, toggle: () => {} });
export const useLocale = () => useContext(Language);
export function LocaleProvider({
  initial,
  children,
}: {
  initial: Locale;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState(initial);
  function toggle() {
    const next = locale === "fa" ? "en" : "fa";
    document.cookie =
      "sideb-lang=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
    document.documentElement.lang = next;
    document.documentElement.dir = next === "fa" ? "rtl" : "ltr";
    setLocale(next);
  }
  return (
    <Language.Provider value={{ ...locales[locale], toggle }}>
      {children}
    </Language.Provider>
  );
}

export function LanguageSwitch() {
  const { fa, toggle } = useLocale();
  return (
    <button
      type="button"
      className="language"
      lang={fa ? "en" : "fa"}
      dir={fa ? "ltr" : "rtl"}
      onClick={toggle}
    >
      <Languages aria-hidden="true" />
      {fa ? "English" : "فارسی"}
    </button>
  );
}
