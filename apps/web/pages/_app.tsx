import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/vazirmatn";
import "../emoji/color.css";
import { LocaleProvider, useLocale } from "../i18n";
import "../style.css";
import "../social.css";
import "../yours.css";
import type { AppProps } from "next/app";
import Head from "next/head";
export default function App({ Component, pageProps }: AppProps) {
  return (
    <LocaleProvider initial={pageProps.locale ?? "en"}>
      <Metadata />
      <Component {...pageProps} />
    </LocaleProvider>
  );
}
function Metadata() {
  const { tr } = useLocale();
  return (
    <Head>
      <title>{tr("Side B · Mood discovery")}</title>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="referrer" content="no-referrer" />
    </Head>
  );
}
