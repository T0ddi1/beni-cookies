import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import { site } from "@/config/site";
import Script from "next/script";
import "./globals.css";

/** Antes de tudo: tira o "#secao" do endereço e desliga a restauração de rolagem do navegador,
 * para a página abrir sempre no começo (o SmoothScroll garante o topo depois do carregamento). */
const INICIO_NO_TOPO = `(function(){try{history.scrollRestoration="manual";if(location.hash){history.replaceState(null,"",location.pathname+location.search)}}catch(e){}})();`;

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.nome} — Cookies artesanais recheados`,
    template: `%s · ${site.nome}`,
  },
  description: site.descricao,
  keywords: ["cookies artesanais", "cookie recheado", "cookie Ninho com Nutella", "Cookietone", "Beni Cookies", "presente de Natal"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: site.locale,
    url: "/",
    siteName: site.nome,
    title: `${site.nome} — Cookies artesanais recheados`,
    description: site.descricao,
    images: [{ url: "/images/og-beni-cookies.jpg", width: 1200, height: 630, alt: "Cookie Beni partido ao meio com recheio cremoso" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.nome} — Cookies artesanais recheados`,
    description: site.descricao,
    images: ["/images/og-beni-cookies.jpg"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f6ede0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // animação completa sempre (inclusive com "reduzir movimento" ligado no sistema)
  return (
    <html lang="pt-BR" className={`${fraunces.variable} ${instrument.variable} antialiased`} data-motion="full" suppressHydrationWarning>
      <body>
        <Script id="inicio-no-topo" strategy="beforeInteractive">
          {INICIO_NO_TOPO}
        </Script>
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
