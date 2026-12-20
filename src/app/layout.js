import { Fraunces, Source_Sans_3 } from "next/font/google";
import Script from "next/script";
import { builderGtmIdForRequest } from "@/lib/google-ads-server";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata = {
  title: "Easy Website — First draft sites you click to edit",
  description:
    "Pick your business type, get a first draft, then click to edit your website. Built for non-tech business owners.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Easy Website",
    description: "First draft sites you click to edit.",
    type: "website",
  },
};

export default async function RootLayout({ children }) {
  const gtmId = await builderGtmIdForRequest();

  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      {gtmId ? (
        <Script id="google-tag-manager" strategy="beforeInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      ) : null}
      <body className="min-h-full flex flex-col font-[family-name:var(--font-sans)]">
        {gtmId ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
              title="Google Tag Manager"
            />
          </noscript>
        ) : null}
        {children}
      </body>
    </html>
  );
}
