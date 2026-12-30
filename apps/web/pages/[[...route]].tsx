import type { GetServerSideProps } from "next";
import { Studio } from "../studio";
import { initialLocale, type Locale } from "../i18n";
type Props = { page: string; token: string; status: number; locale: Locale };
export default function Page(props: Props) {
  return <Studio {...props} />;
}
export const getServerSideProps: GetServerSideProps<Props> = async ({
  params,
  req,
  res,
}) => {
  const [page = "home", token = "", ...extra] = (params?.route ??
    []) as string[];
  const valid = [
    "home",
    "connect",
    "yours",
    "inbox",
    "alerts",
    "discover",
    "favorites",
    "collections",
    "history",
    "following",
    "profile",
    "admin",
    "c",
    "m",
  ].includes(page);
  const shared = ["c", "m"].includes(page);
  let status =
    valid && !extra.length && (shared ? /^[\w-]{32}$/.test(token) : !token)
      ? 200
      : 404;
  res.setHeader("Cache-Control", "private, no-store");
  if (status === 200 && (page === "admin" || shared)) {
    const endpoint = shared
      ? "public/" + (page === "m" ? "cards" : "collections") + "/" + token
      : "admin/usage";
    try {
      const r = await fetch(
        (process.env.INTERNAL_API || "http://127.0.0.1:4000") +
          "/api/" +
          endpoint,
        {
          headers: { cookie: req.headers.cookie || "" },
          signal: AbortSignal.timeout(3000),
        },
      );
      status = r.status;
      await r.body?.cancel();
    } catch {
      status = 503;
    }
  }
  res.statusCode = status;
  const locale = initialLocale(
    req.cookies["sideb-lang"],
    req.headers["accept-language"],
  );
  return { props: { page, token, status, locale } };
};
