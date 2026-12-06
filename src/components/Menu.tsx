"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { site, type Combo, type Produto } from "@/config/site";
import { gsap, MQ, useGSAP } from "@/lib/gsap";
import { formatarPreco, whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

const DEV = process.env.NODE_ENV === "development";

function Quantidade({ valor, onChange, nome }: { valor: number; onChange: (v: number) => void; nome: string }) {
  return (
    <div className="flex items-center rounded-full border border-chocolate/15 bg-white/50" role="group" aria-label={`Quantidade de ${nome}`}>
      <button type="button" className="grid h-10 w-10 place-items-center rounded-full text-lg transition hover:bg-chocolate/5 disabled:opacity-30" onClick={() => onChange(Math.max(1, valor - 1))} disabled={valor <= 1} aria-label="Diminuir quantidade">
        −
      </button>
      <span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">
        {valor}
      </span>
      <button type="button" className="grid h-10 w-10 place-items-center rounded-full text-lg transition hover:bg-chocolate/5" onClick={() => onChange(Math.min(99, valor + 1))} aria-label="Aumentar quantidade">
        +
      </button>
    </div>
  );
}

function Card({ p, index }: { p: Produto; index: number }) {
  const [qtd, setQtd] = useState(1);
  const imgRef = useRef<HTMLDivElement>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(imgRef.current, { rotateY: x * 8, rotateX: -y * 8, duration: 0.8, ease: "power3.out" });
  };
  const onLeave = () => gsap.to(imgRef.current, { rotateY: 0, rotateX: 0, duration: 1, ease: "elastic.out(1, 0.6)" });

  const destaque = Boolean(p.destaque);

  return (
    <article
      className={`menu-card group relative flex flex-col ${destaque ? "md:col-span-12 md:grid md:grid-cols-12 md:items-center md:gap-12" : "md:col-span-4"}`}
      aria-labelledby={`produto-${p.id}`}
    >
      <div className={`[perspective:1000px] ${destaque ? "md:col-span-7" : ""}`} onPointerMove={onMove} onPointerLeave={onLeave}>
        <div ref={imgRef} className={`relative overflow-hidden rounded-[2rem] bg-areia shadow-[0_40px_80px_-40px_rgba(58,33,22,0.55)] will-change-transform ${destaque ? "aspect-[5/4]" : "aspect-square"}`}>
          <Image
            src={p.imagem}
            alt={p.imagemAlt}
            fill
            sizes={destaque ? "(max-width: 768px) 100vw, 60vw" : "(max-width: 768px) 100vw, 33vw"}
            className="menu-img object-cover transition-transform duration-[1.4s] ease-[var(--ease-out-expo)] group-hover:scale-[1.06]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-cacau/35 via-transparent to-transparent" />
          <span className="font-display absolute left-5 top-4 text-sm text-creme/90">{String(index + 1).padStart(2, "0")}</span>
          {p.disponibilidade && (
            <span className="absolute right-4 top-4 rounded-full bg-creme/90 px-3 py-1 text-xs font-semibold text-chocolate backdrop-blur">{p.disponibilidade}</span>
          )}
          {DEV && p.provisoria && (
            <span className="absolute bottom-4 left-4 rounded-full bg-black/60 px-3 py-1 text-[0.65rem] uppercase tracking-widest text-white">Imagem provisória</span>
          )}
        </div>
      </div>

      <div className={`${destaque ? "mt-8 md:col-span-5 md:mt-0" : "mt-6"}`}>
        {destaque && <p className="eyebrow mb-4 text-marca">O favorito da casa</p>}
        {p.tags && (
          <ul className="mb-3 flex flex-wrap gap-2" aria-label="Destaques">
            {p.tags.map((t) => (
              <li key={t} className="rounded-full border border-marca/25 px-3 py-1 text-xs text-marca">
                {t}
              </li>
            ))}
          </ul>
        )}
        <h3 id={`produto-${p.id}`} className={`font-display font-[380] leading-[1.02] text-chocolate ${destaque ? "text-[clamp(2.3rem,4.4vw,3.9rem)]" : "text-[1.75rem]"}`}>
          {p.nome}
        </h3>
        <p className={`mt-3 leading-relaxed text-chocolate/70 ${destaque ? "max-w-md text-lg" : ""}`}>{p.descricao}</p>
        <p className={`mt-4 font-semibold text-chocolate ${p.preco === null ? "text-base text-chocolate/60" : "font-display text-2xl"}`}>{formatarPreco(p.preco)}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Quantidade valor={qtd} onChange={setQtd} nome={p.nome} />
          <a
            href={whatsappLink(site.mensagens.produto(p.nome, qtd))}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary !py-3"
            aria-label={`Pedir ${qtd} ${p.nome} pelo WhatsApp`}
          >
            <WhatsAppIcon className="h-4 w-4" />
            Pedir pelo WhatsApp
          </a>
        </div>
      </div>
    </article>
  );
}

function ComboCard({ c }: { c: Combo }) {
  const unica = c.fotos.length === 1;
  return (
    <article className="combo-card flex flex-col rounded-[2rem] border border-chocolate/10 bg-white/55 p-6 shadow-[0_30px_70px_-45px_rgba(58,33,22,0.55)] md:p-8" aria-labelledby={`combo-${c.id}`}>
      <div className="flex items-center" aria-hidden>
        {unica ? (
          <div className="relative h-24 w-24 overflow-hidden rounded-2xl ring-4 ring-creme">
            <Image src={c.fotos[0]} alt="" fill sizes="96px" className="object-cover" />
          </div>
        ) : (
          c.fotos.map((f, i) => (
            <div key={f} className="relative -ml-3 h-16 w-16 overflow-hidden rounded-full ring-4 ring-creme first:ml-0 md:h-[4.5rem] md:w-[4.5rem]" style={{ zIndex: c.fotos.length - i }}>
              <Image src={f} alt="" fill sizes="72px" className="object-cover" />
            </div>
          ))
        )}
      </div>
      <h3 id={`combo-${c.id}`} className="font-display mt-6 text-[1.7rem] font-[380] leading-tight text-chocolate">
        {c.nome}
      </h3>
      <p className="mt-2 text-chocolate/70">{c.descricao}</p>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Itens do combo">
        {c.itens.map((i) => (
          <li key={i} className="rounded-full border border-marca/25 px-3 py-1 text-xs text-marca">
            {i}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">
        {c.preco !== null && (
          <p className="flex items-baseline gap-3">
            <span className="font-display text-2xl font-semibold text-chocolate">{formatarPreco(c.preco)}</span>
            {c.precoDe !== undefined && (
              <span className="text-sm text-chocolate/45 line-through" aria-label={`De ${formatarPreco(c.precoDe)}`}>
                {formatarPreco(c.precoDe)}
              </span>
            )}
          </p>
        )}
        <a href={whatsappLink(site.mensagens.combo(c.nome))} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4 !py-3" aria-label={`Pedir ${c.nome} pelo WhatsApp`}>
          <WhatsAppIcon className="h-4 w-4" />
          Pedir combo
        </a>
      </div>
    </article>
  );
}

export function Menu() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MQ.desktop}, ${MQ.mobile}`, () => {
        const q = gsap.utils.selector(root);
        gsap.from(q(".menu-title .line-mask > span"), {
          yPercent: 110,
          duration: 1.3,
          ease: "expo.out",
          stagger: 0.08,
          scrollTrigger: { trigger: q(".menu-title")[0], start: "top 85%" },
        });
        gsap.from(q(".combo-card"), { y: 60, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.1, scrollTrigger: { trigger: q(".combos")[0], start: "top 85%" } });
        q(".menu-card").forEach((card) => {
          gsap.from(card, { y: 90, opacity: 0, duration: 1.3, ease: "expo.out", scrollTrigger: { trigger: card, start: "top 88%" } });
          const img = card.querySelector(".menu-img");
          if (img) gsap.fromTo(img, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: true } });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="cardapio"
      aria-labelledby="cardapio-titulo"
      className="relative z-20 -mt-[7vh] rounded-t-[2.5rem] bg-creme px-6 pb-28 pt-24 shadow-[0_-30px_80px_-30px_rgba(0,0,0,0.5)] md:-mt-[9vh] md:rounded-t-[4rem] md:px-10 md:pb-40 md:pt-36"
    >
      <div className="mx-auto max-w-[1320px]">
        <header className="mb-16 grid gap-8 md:mb-24 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="eyebrow mb-6 text-marca">Cardápio</p>
            <h2 id="cardapio-titulo" className="menu-title font-display text-[clamp(2.6rem,6.4vw,5.6rem)] font-[360] leading-[0.95] text-chocolate">
              <span className="line-mask">
                <span>Escolha o seu</span>
              </span>
              <span className="line-mask">
                <span>
                  <em className="text-marca">favorito.</em>
                </span>
              </span>
            </h2>
          </div>
          <p className="max-w-sm text-chocolate/70 md:col-span-4 md:col-start-9">
            Escolha a quantidade e envie o pedido pelo WhatsApp. Encomende com pelo menos 3 dias de antecedência.
          </p>
        </header>

        <div className="grid gap-x-8 gap-y-20 md:grid-cols-12 md:gap-y-28">
          {site.cardapio.map((p, i) => (
            <Card key={p.id} p={p} index={i} />
          ))}
        </div>

        {site.combos.length > 0 && (
          <div className="combos mt-28 md:mt-40" aria-labelledby="combos-titulo">
            <div className="mb-10 flex flex-col justify-between gap-4 md:mb-14 md:flex-row md:items-end">
              <div>
                <p className="eyebrow mb-4 text-marca">Combos</p>
                <h3 id="combos-titulo" className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] font-[360] leading-none text-chocolate">
                  Mais sabores, <em className="text-marca">melhor preço.</em>
                </h3>
              </div>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {site.combos.map((c) => (
                <ComboCard key={c.id} c={c} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
