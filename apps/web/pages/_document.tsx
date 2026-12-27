import Document, { Html, Head, Main, NextScript } from "next/document";

export default class SideBDocument extends Document {
  render() {
    const fa = this.props.__NEXT_DATA__.props.pageProps?.locale === "fa";
    return (
      <Html lang={fa ? "fa" : "en"} dir={fa ? "rtl" : "ltr"}>
        <Head />
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}
