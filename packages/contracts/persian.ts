export const persianMusic = {
  calm: "آرام",
  nostalgic: "نوستالژیک",
  energetic: "پرانرژی",
  sad: "غمگین",
  focused: "متمرکز",
  happy: "شاد",
  dreamy: "رؤیایی",
  romantic: "عاشقانه",
  quiet: "آرام",
  instrumental: "بی‌کلام",
  melodic: "ملودیک",
  acoustic: "آکوستیک",
  indie: "ایندی",
  dance: "رقص",
  folk: "فولک",
  ambient: "امبینت",
  pop: "پاپ",
  electronic: "الکترونیک",
  soul: "سول",
  variety: "تنوع",
  Morning: "صبح",
  Afternoon: "بعدازظهر",
  Evening: "عصر",
  Night: "شب",
  "A few tracks for this moment.": "چند آهنگ برای همین لحظه.",
  "Found through this mood’s catalog search.":
    "این آهنگ با جست‌وجوی حال‌وهوایت پیدا شد.",
} as const;

function tr(key: string) {
  return Object.hasOwn(persianMusic, key)
    ? persianMusic[key as keyof typeof persianMusic]
    : key;
}

// The demo stores its generated English templates once for all viewers.
// Translate only known templates. Never pass names, user input or catalog titles here.
export function persianGenerated(s: string) {
  let m = /^Its ([a-z ]+) tags match your mood\.$/.exec(s);
  if (m)
    return (
      "با حال‌وهوای " +
      m[1].split(" and ").map(tr).join(" و ") +
      " تو هماهنگ است."
    );
  m = /^A ([a-z, ]+) pick from the catalog\.$/.exec(s);
  if (m)
    return (
      "انتخابی " + m[1].split(", ").map(tr).join(" و ") + " از فهرست موسیقی."
    );
  m = /^A little (\w+) moment to share\.$/.exec(s);
  if (m) return "لحظه‌ای " + tr(m[1]) + " برای تو.";
  m = /^(\w+) (Morning|Night|Afternoon|Evening)$/.exec(s);
  if (m) return tr(m[2]) + " " + tr(m[1].toLowerCase());
  m = /^A (\w+) selection with a touch of (\w+)\.$/.exec(s);
  if (m) return "گلچینی " + tr(m[1]) + " با حال‌وهوای " + tr(m[2]) + ".";
  m = /^(\w+) Frequencies$/.exec(s);
  if (m) return "موج " + tr(m[1].toLowerCase());
  m = /^(\w+) mix$/.exec(s);
  if (m) return "میکس " + tr(m[1]);
  m = /^A selection for (\w+)\.$/.exec(s);
  if (m) return "گلچینی برای حال‌وهوای " + tr(m[1]) + ".";
  return tr(s);
}
