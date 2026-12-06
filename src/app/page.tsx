import { cacheLife } from "next/cache";
import { site } from "@/config/site";
import { campanhaNatalAtiva } from "@/lib/campanha";
import { isPlaceholder } from "@/lib/whatsapp";
import { SmoothScroll } from "@/components/SmoothScroll";
import { Navbar } from "@/components/Navbar";
import { HeroExperience } from "@/components/HeroExperience";
import { Menu } from "@/components/Menu";
import { Cookietone } from "@/components/Cookietone";
import { Differentials } from "@/components/Differentials";
import { FinalCta } from "@/components/FinalCta";
import { Footer } from "@/components/Footer";
import { WhatsAppFloat } from "@/components/WhatsAppFloat";

export default async function Home() {
  "use cache";
  // Revalida a cada hora: no modo "auto" a campanha de Natal entra/sai do ar sozinha, sem novo build.
  cacheLife("hours");
  const agora = new Date();
  const campanhaAtiva = campanhaNatalAtiva(agora);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Bakery",
    name: site.nome,
    description: site.descricao,
    url: site.url,
    image: `${site.url}/images/og-beni-cookies.jpg`,
    logo: `${site.url}/images/logo-beni.png`,
    ...(site.contato.whatsapp ? { telephone: `+${site.contato.whatsapp.replace(/\D/g, "")}` } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: site.contato.endereco.rua,
      addressLocality: site.contato.endereco.cidade,
      addressRegion: site.contato.endereco.uf,
      postalCode: site.contato.endereco.cep,
      addressCountry: "BR",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      opens: "09:00",
      closes: "18:00",
    },
    sameAs: [...new Set(site.redes.map((r) => r.url).filter(Boolean))],
    hasMenu: {
      "@type": "Menu",
      hasMenuSection: {
        "@type": "MenuSection",
        name: "Cookies",
        hasMenuItem: site.cardapio
          .filter((p) => !isPlaceholder(p.nome))
          .map((p) => ({
            "@type": "MenuItem",
            name: p.nome,
            description: p.descricao,
            ...(p.preco !== null ? { offers: { "@type": "Offer", price: p.preco, priceCurrency: "BRL" } } : {}),
          })),
      },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SmoothScroll />
      <Navbar campanhaAtiva={campanhaAtiva} />
      <main id="conteudo">
        <HeroExperience />
        <Menu />
        {campanhaAtiva && <Cookietone />}
        <Differentials />
        <FinalCta campanhaAtiva={campanhaAtiva} />
      </main>
      <Footer campanhaAtiva={campanhaAtiva} ano={agora.getFullYear()} />
      <WhatsAppFloat />
    </>
  );
}
