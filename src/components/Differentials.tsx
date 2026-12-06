"use client";

import { useRef } from "react";
import { gsap, MQ, useGSAP } from "@/lib/gsap";
import { ChatIcon, ChocolateIcon, DripIcon, HandIcon } from "./icons";

const ITENS = [
  { icon: HandIcon, titulo: "Artesanal", texto: "Produção artesanal, com cuidado em cada etapa — da massa ao recheio." },
  { icon: ChocolateIcon, titulo: "Chocolate nobre", texto: "A massa leva um blend de chocolate nobre, que dá sabor e profundidade." },
  { icon: DripIcon, titulo: "Recheio generoso", texto: "Recheio cremoso de verdade, que aparece em cada mordida." },
  { icon: ChatIcon, titulo: "Pedido sem complicação", texto: "Escolha o sabor no site e finalize direto pelo WhatsApp." },
];

const FAIXA = ["Cookies artesanais", "Chocolate nobre", "Recheio generoso", "Feito com carinho", "Beni Cookies"];

export function Differentials() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MQ.desktop}, ${MQ.mobile}`, () => {
        const q = gsap.utils.selector(root);
        gsap.from(q(".dif-title .line-mask > span"), { yPercent: 110, duration: 1.3, ease: "expo.out", stagger: 0.08, scrollTrigger: { trigger: q(".dif-title")[0], start: "top 85%" } });
        gsap.from(q(".dif-item"), { y: 60, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.1, scrollTrigger: { trigger: q(".dif-grid")[0], start: "top 82%" } });
        gsap.from(q(".dif-line"), { scaleX: 0, transformOrigin: "left", duration: 1.6, ease: "expo.out", stagger: 0.1, scrollTrigger: { trigger: q(".dif-grid")[0], start: "top 82%" } });
        gsap.to(q(".dif-marquee"), { xPercent: -12, ease: "none", scrollTrigger: { trigger: q(".dif-marquee")[0], start: "top bottom", end: "bottom top", scrub: true } });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="diferenciais" aria-labelledby="dif-titulo" className="relative overflow-hidden bg-creme pb-28 pt-20 md:pb-40 md:pt-28">
      <div className="mx-auto max-w-[1320px] px-6 md:px-10">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="eyebrow mb-6 text-marca">Por que Beni</p>
            <h2 id="dif-titulo" className="dif-title font-display text-[clamp(2.5rem,5.6vw,4.8rem)] font-[360] leading-[0.96] text-chocolate">
              <span className="line-mask">
                <span>Feito para ser</span>
              </span>
              <span className="line-mask">
                <span>
                  <em className="text-marca">dividido</em>
                </span>
              </span>
              <span className="line-mask">
                <span>(ou não).</span>
              </span>
            </h2>
          </div>
          <ul className="dif-grid grid gap-x-10 gap-y-12 sm:grid-cols-2 md:col-span-7">
            {ITENS.map(({ icon: Icon, titulo, texto }, i) => (
              <li key={titulo} className="dif-item">
                <div className="dif-line mb-6 h-px w-full bg-chocolate/15" />
                <div className="flex items-start gap-5">
                  <span className="font-display text-sm text-marca">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <Icon className="h-10 w-10 text-caramelo" />
                    <h3 className="font-display mt-4 text-2xl font-[400] text-chocolate">{titulo}</h3>
                    <p className="mt-2 leading-relaxed text-chocolate/70">{texto}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-24 md:mt-36" aria-hidden>
        <div className="dif-marquee flex whitespace-nowrap">
          <div className="marquee-track flex shrink-0">
            {[...FAIXA, ...FAIXA, ...FAIXA, ...FAIXA].map((t, i) => (
              <span key={i} className="font-display flex items-center text-[clamp(3rem,9vw,8.5rem)] font-[330] leading-none text-chocolate/[0.88]">
                <span className={i % 2 ? "italic text-marca" : ""}>{t}</span>
                <span className="mx-8 inline-block h-4 w-4 rounded-full bg-caramelo md:mx-14 md:h-6 md:w-6" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
