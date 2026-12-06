"use client";

import Image from "next/image";
import { useRef } from "react";
import { site } from "@/config/site";
import { gsap, MQ, useGSAP } from "@/lib/gsap";
import { isPlaceholder, whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

const DEV = process.env.NODE_ENV === "development";

export function FinalCta({ campanhaAtiva }: { campanhaAtiva: boolean }) {
  const root = useRef<HTMLElement>(null);
  const c = site.contato;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MQ.desktop}, ${MQ.mobile}`, () => {
        const q = gsap.utils.selector(root);
        gsap.fromTo(q(".cta-media"), { clipPath: "inset(12% 8% 12% 8% round 3rem)" }, { clipPath: "inset(0% 0% 0% 0% round 0rem)", ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "top top", scrub: true } });
        gsap.fromTo(q(".cta-img"), { scale: 1.25, yPercent: -6 }, { scale: 1.05, yPercent: 6, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
        gsap.from(q(".cta-in"), { yPercent: 110, duration: 1.3, ease: "expo.out", stagger: 0.08, scrollTrigger: { trigger: q(".cta-h")[0], start: "top 80%" } });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const e = c.endereco;
  const info = [
    { k: "Onde estamos", v: `${e.rua} · ${e.bairro}, ${e.cidade} – ${e.uf}` },
    { k: "Retirada e entregas", v: c.areaEntrega },
    { k: "Antecedência", v: c.antecedencia },
    { k: "Pagamento", v: c.pagamento },
  ].filter((i) => DEV || !isPlaceholder(i.v));

  return (
    <section ref={root} id="pedidos" aria-labelledby="cta-titulo" className="relative min-h-[100svh] overflow-hidden bg-cacau text-creme">
      <div className="cta-media absolute inset-0 overflow-hidden">
        <Image src="/images/produtos/nuteninho-cta.webp" alt="" fill sizes="100vw" className="cta-img object-cover object-[50%_45%]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(30,18,12,0.55)_0%,rgba(30,18,12,0.35)_40%,rgba(30,18,12,0.92)_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_80%,rgba(30,18,12,0.8),transparent)]" />
      </div>

      <div className="relative mx-auto flex min-h-[100svh] max-w-[1320px] flex-col justify-end px-6 pb-16 pt-40 md:px-10 md:pb-24">
        <p className="eyebrow mb-6 text-caramelo-claro">Pedidos</p>
        <h2 id="cta-titulo" className="cta-h font-display max-w-4xl text-[clamp(2.7rem,7vw,6.6rem)] font-[340] leading-[0.92]">
          <span className="line-mask">
            <span className="cta-in">Seu próximo cookie</span>
          </span>
          <span className="line-mask">
            <span className="cta-in">favorito está a</span>
          </span>
          <span className="line-mask">
            <span className="cta-in">
              <em className="text-caramelo-claro">uma mensagem.</em>
            </span>
          </span>
        </h2>
        <div className="mt-10 flex flex-wrap gap-3">
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-gold !px-7 !py-4 text-base">
            <WhatsAppIcon className="h-5 w-5" />
            Pedir pelo WhatsApp
          </a>
          {campanhaAtiva && (
            <a href="#cookietone" className="btn btn-ghost text-creme">
              Ver o Cookietone
            </a>
          )}
        </div>
        <dl className="mt-16 grid gap-6 border-t border-creme/15 pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {info.map((i) => (
            <div key={i.k}>
              <dt className="eyebrow text-creme/50">{i.k}</dt>
              <dd className="mt-2 text-creme/85">{i.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
