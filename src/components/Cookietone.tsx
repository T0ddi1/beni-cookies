"use client";

import Image from "next/image";
import { useId, useMemo, useRef, useState } from "react";
import { site } from "@/config/site";
import { gsap, MQ, useGSAP } from "@/lib/gsap";
import { formatarPreco, isPlaceholder, mensagemCookietone, whatsappLink, type PedidoCookietone } from "@/lib/whatsapp";
import { GiftIcon, Sparkle, WhatsAppIcon } from "./icons";

const natal = site.natal;
const DEV = process.env.NODE_ENV === "development";

/** Luzes douradas desfocadas (posições fixas para evitar diferenças entre servidor e cliente). */
const BOKEH = [
  [8, 18, 90, 0.5], [18, 72, 140, 1.4], [30, 30, 40, 0.8], [44, 86, 70, 1.1], [58, 12, 110, 0.6], [66, 64, 50, 1.6],
  [78, 26, 160, 0.9], [88, 78, 80, 1.3], [94, 44, 36, 0.7], [4, 52, 60, 1.8], [36, 58, 26, 0.5], [72, 92, 120, 1.2],
  [52, 40, 22, 2.0], [24, 8, 54, 1.0],
] as const;
const SPARKLES = [
  [12, 30, 14, 0], [26, 64, 10, 1.2], [40, 20, 8, 2.1], [62, 76, 12, 0.6], [76, 14, 16, 1.7], [86, 58, 9, 0.3], [52, 88, 11, 2.6], [92, 30, 7, 1.1],
] as const;

function Bokeh({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {BOKEH.map(([x, y, s, d], i) => (
        <span
          key={i}
          data-depth={d}
          className="ct-bokeh absolute rounded-full will-change-transform"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: s,
            height: s,
            background: "radial-gradient(circle, rgba(242,220,170,0.75), rgba(214,173,104,0.25) 45%, transparent 70%)",
            filter: `blur(${Math.round(s / 14)}px)`,
            opacity: 0.55,
          }}
        />
      ))}
      {SPARKLES.map(([x, y, s, delay], i) => (
        <Sparkle key={`s${i}`} className="twinkle absolute text-ouro-claro" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${delay}s` }} />
      ))}
    </div>
  );
}

function OptionCard({
  name,
  value,
  checked,
  onChange,
  title,
  desc,
  price,
  priceText,
  image,
  disabled = false,
  icon,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  title: string;
  desc: string;
  price: number | null;
  priceText?: string;
  image?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <label
      className={`group relative flex flex-col rounded-3xl border p-6 transition-all duration-500 ease-[var(--ease-out-expo)] ${image ? "max-sm:grid max-sm:grid-cols-[5.5rem_1fr] max-sm:content-start max-sm:gap-x-4 max-sm:p-4" : ""} ${
        disabled
          ? "cursor-not-allowed border-ouro/10 opacity-45"
          : checked
            ? "cursor-pointer border-ouro bg-ouro/10 shadow-[0_0_0_1px_rgba(214,173,104,0.6),0_30px_60px_-30px_rgba(214,173,104,0.45)]"
            : "cursor-pointer border-ouro/20 bg-white/[0.03] hover:-translate-y-1 hover:border-ouro/50"
      }`}
    >
      <input type="radio" name={name} value={value} checked={checked && !disabled} disabled={disabled} onChange={() => onChange(value)} className="sr-only" />
      {image && (
        <span className="relative -mx-2 -mt-2 mb-5 block aspect-square overflow-hidden rounded-2xl max-sm:row-span-3 max-sm:m-0 max-sm:self-start">
          <Image src={image} alt="" fill sizes="(max-width: 768px) 90vw, 20vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
        </span>
      )}
      <span className={`flex items-start justify-between gap-4 ${image ? "max-sm:absolute max-sm:right-4 max-sm:top-4" : ""}`}>
        <span className="text-ouro-claro">{icon}</span>
        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition ${checked ? "border-ouro bg-ouro" : "border-ouro/40"}`} aria-hidden>
          <span className={`h-2 w-2 rounded-full bg-vinho transition ${checked ? "scale-100" : "scale-0"}`} />
        </span>
      </span>
      <span className={`font-display mt-4 text-2xl font-[380] leading-tight text-creme ${image ? "max-sm:mt-0 max-sm:pr-8 max-sm:text-xl" : ""}`}>{title}</span>
      <span className={`mt-2 text-sm leading-relaxed text-creme/60 ${image ? "max-sm:mt-1 max-sm:text-[0.8rem] max-sm:leading-snug" : ""}`}>{desc}</span>
      <span className={`mt-auto pt-4 text-sm font-semibold text-ouro-claro ${image ? "max-sm:col-start-2 max-sm:pt-2" : ""}`}>{priceText ?? formatarPreco(price)}</span>
    </label>
  );
}

export function Cookietone() {
  const root = useRef<HTMLElement>(null);
  const formId = useId();

  const [sabor, setSabor] = useState(natal.sabores[0]?.nome ?? "");
  const [formato, setFormato] = useState(natal.presentes[0]?.nome ?? "");
  const [quantidade, setQuantidade] = useState(1);
  const [entrega, setEntrega] = useState<PedidoCookietone["entrega"]>("Entrega");
  const [data, setData] = useState("");
  const [nome, setNome] = useState("");
  const [cartao, setCartao] = useState("");

  const todosSabores = Boolean(natal.presentes.find((f) => f.nome === formato)?.todosSabores);
  const mensagem = useMemo(
    () =>
      mensagemCookietone({
        sabor: todosSabores ? "" : sabor,
        formato: todosSabores ? `${formato} (os ${natal.sabores.length} sabores)` : formato,
        quantidade,
        entrega,
        data,
        nome,
        cartao,
      }),
    [sabor, formato, todosSabores, quantidade, entrega, data, nome, cartao],
  );

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add({ desktop: MQ.desktop, mobile: MQ.mobile }, (ctx) => {
        const desktop = Boolean(ctx.conditions?.desktop);

        // 1) transição cinematográfica: creme da marca -> noite de Natal
        const intro = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: q(".ct-intro")[0], start: "top top", end: "bottom bottom", scrub: 0.8 },
        });
        intro
          .fromTo(q(".ct-night"), { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0)
          .fromTo(q(".ct-sweep"), { xPercent: -120, opacity: 0 }, { xPercent: 120, opacity: 1, duration: 0.5, ease: "power1.inOut" }, 0.05)
          .to(q(".ct-sweep"), { opacity: 0, duration: 0.1 }, 0.45)
          .fromTo(q(".ct-intro .ct-bokeh-wrap"), { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.2)
          .fromTo(q(".ct-kicker"), { autoAlpha: 0, letterSpacing: "0.9em" }, { autoAlpha: 1, letterSpacing: "0.32em", duration: 0.2 }, 0.22)
          .fromTo(q(".ct-h2 .line-mask > span"), { yPercent: 115 }, { yPercent: 0, duration: 0.2, stagger: 0.05, ease: "power3.out" }, 0.28)
          .to(q(".ct-h2-wrap"), { autoAlpha: 0, y: -40, duration: 0.12 }, 0.58);
        q(".ct-not").forEach((el, i) => {
          intro.fromTo(el, { autoAlpha: 0, y: 40, filter: "blur(8px)" }, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.08, ease: "power2.out" }, 0.64 + i * 0.1);
        });
        intro.to({}, { duration: 0.06 });

        // 2) revelação do Cookietone: a moldura se abre e a câmera aproxima até o recheio
        const open = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: q(".ct-stage")[0], start: "top top", end: desktop ? "+=240%" : "+=200%", pin: true, scrub: 0.9, anticipatePin: 1 },
        });
        open
          .fromTo(q(".ct-frame"), { clipPath: "inset(16% 16% 16% 16% round 48px)", scale: 0.86, y: 40 }, { clipPath: "inset(0% 0% 0% 0% round 40px)", scale: 1, y: 0, duration: 0.4, ease: "power2.out" }, 0)
          .fromTo(q(".ct-photo"), { scale: 1.3, filter: "brightness(0.55) saturate(0.8)" }, { scale: 1, filter: "brightness(1) saturate(1)", duration: 0.4, ease: "power2.out" }, 0)
          .fromTo(q(".ct-ring"), { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.4 }, 0.05)
          .to(q(".ct-photo"), { scale: desktop ? 1.75 : 1.9, duration: 0.5, ease: "power1.inOut" }, 0.45)
          .fromTo(q(".ct-glint"), { xPercent: -140, opacity: 0 }, { xPercent: 140, opacity: 1, duration: 0.35, ease: "power1.inOut" }, 0.5)
          .to(q(".ct-glint"), { opacity: 0, duration: 0.08 }, 0.8)
          .fromTo(q(".ct-light"), { opacity: 0.35, scale: 0.8 }, { opacity: 1, scale: 1.25, duration: 0.8 }, 0.1)
          .fromTo(q(".ct-warm"), { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0.3)
          .fromTo(q(".ct-copy-a"), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.08)
          .to(q(".ct-copy-a"), { autoAlpha: 0, y: -30, duration: 0.08 }, 0.42)
          .fromTo(q(".ct-copy-b"), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.6);
        open.to({}, { duration: 0.12 });

        // 3) entrada dos cards e parallax das luzes
        q(".ct-reveal").forEach((el) =>
          gsap.from(el, { y: 70, opacity: 0, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 88%" } }),
        );
        q(".ct-bokeh").forEach((el) => {
          const d = Number((el as HTMLElement).dataset.depth);
          gsap.to(el, { y: -160 * d, ease: "none", scrollTrigger: { trigger: el.closest(".ct-bokeh-scope"), start: "top bottom", end: "bottom top", scrub: true } });
        });
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  // data-ancora-vh: o link "Cookietone" para já na noite de Natal, com o título à vista (não no creme inicial)
  return (
    <section ref={root} id="cookietone" data-ancora-vh="0.73" aria-labelledby="cookietone-titulo" className="relative bg-vinho text-creme">
      {/* 1. transição */}
      <div className="ct-intro ct-bokeh-scope relative h-[100svh] animado:h-[240vh]">
        <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden">
          <div aria-hidden className="absolute inset-0 bg-creme" />
          <div aria-hidden className="ct-night absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_40%,#4a1620_0%,#2a0c11_55%,#16060a_100%)] opacity-100 animado:opacity-0" />
          <div aria-hidden className="ct-sweep pointer-events-none absolute inset-y-0 left-0 w-[70vw] -skew-x-12 bg-[linear-gradient(90deg,transparent,rgba(242,220,170,0.35),rgba(255,240,205,0.6),rgba(242,220,170,0.35),transparent)] opacity-0 blur-2xl" />
          <div className="ct-bokeh-wrap absolute inset-0">
            <Bokeh />
          </div>
          <div className="grain grain-light absolute inset-0 overflow-hidden" aria-hidden />

          <div className="relative z-10 px-6 text-center">
            <div className="ct-h2-wrap">
              <p className="ct-kicker eyebrow mb-8 text-ouro">Edição especial de Natal</p>
              <h2 id="cookietone-titulo" className="ct-h2 font-display text-[clamp(2.8rem,8vw,7.4rem)] font-[340] leading-[0.92] text-creme">
                <span className="line-mask">
                  <span>O Natal ganhou</span>
                </span>
                <span className="line-mask">
                  <span>
                    um <em className="text-ouro-claro">novo sabor.</em>
                  </span>
                </span>
              </h2>
            </div>
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 space-y-2 px-6 md:space-y-4" aria-label="Não é panetone. Não é apenas cookie. É Cookietone.">
              <p className="ct-not font-display invisible text-[clamp(1.6rem,4vw,3.2rem)] font-[340] text-creme/70" aria-hidden>
                Não é panetone.
              </p>
              <p className="ct-not font-display invisible text-[clamp(1.6rem,4vw,3.2rem)] font-[340] text-creme/70" aria-hidden>
                Não é apenas cookie.
              </p>
              <p className="ct-not font-display invisible text-[clamp(3rem,9vw,8rem)] font-[360] leading-none" aria-hidden>
                É <em className="bg-[linear-gradient(100deg,#f2dcaa,#d6ad68_40%,#fff1cf_55%,#c89550)] bg-clip-text text-transparent">Cookietone.</em>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. abertura */}
      <div className="ct-stage relative h-[100svh] min-h-[620px] overflow-hidden">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(80%_70%_at_50%_45%,#4a1620_0%,#2a0c11_60%,#16060a_100%)]" />
        <div aria-hidden className="ct-warm absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_55%,rgba(120,60,25,0.55),transparent_70%)] opacity-0" />
        <div aria-hidden className="ct-light absolute left-1/2 top-[52%] h-[90vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,214,150,0.5),rgba(214,150,80,0.15)_60%,transparent)]" />
        <div className="ct-bokeh-scope absolute inset-0 opacity-70">
          <Bokeh />
        </div>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-b from-transparent to-vinho" />
        <div aria-hidden className="absolute inset-x-0 top-0 h-[20%] bg-gradient-to-t from-transparent to-[#1c070b]" />

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative mt-[2vh] aspect-[568/599] w-[84vw] shrink-0 md:mt-[8vh] md:h-[56vh] md:w-auto">
            <div aria-hidden className="ct-ring absolute -inset-3 rounded-[3rem] border border-ouro/30 md:-inset-5" />
            <div className="ct-frame relative h-full w-full overflow-hidden rounded-[2.5rem] shadow-[0_60px_120px_-40px_rgba(0,0,0,0.8),0_0_80px_-20px_rgba(214,173,104,0.35)] will-change-transform">
              <Image
                src={natal.imagemAberto}
                alt={natal.imagemAbertoAlt}
                fill
                sizes="(max-width: 768px) 84vw, 60vh"
                className="ct-photo object-cover [transform-origin:50%_66%] will-change-transform"
              />
              <div aria-hidden className="absolute inset-0 rounded-[2.5rem] ring-1 ring-inset ring-ouro-claro/40" />
              <div aria-hidden className="ct-glint pointer-events-none absolute inset-y-0 left-1/4 w-1/2 -skew-x-12 bg-[linear-gradient(90deg,transparent,rgba(255,240,205,0.35),transparent)] opacity-0" />
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-[11%] z-10 px-6 text-center md:top-[13%]">
          <p className="ct-copy-a font-display text-[clamp(1.75rem,4vw,3.4rem)] font-[340] leading-none animado:invisible">
            Por fora, <em className="text-ouro-claro">surpreendente.</em>
          </p>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-[13%] z-10 px-6 text-center md:bottom-[5%]">
          <p className="ct-copy-b font-display text-[clamp(1.75rem,4vw,3.4rem)] font-[340] leading-none animado:invisible">
            Por dentro, <em className="text-ouro-claro">irresistível.</em>
          </p>
        </div>
      </div>

      {/* 3. produto, sabores, presentes e encomenda */}
      <div className="ct-bokeh-scope relative overflow-hidden px-6 pb-10 pt-24 md:px-10 md:pt-36">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_40%_at_80%_10%,rgba(74,22,32,0.9),transparent_70%)]" />
        <Bokeh className="opacity-40" />
        <div className="relative mx-auto max-w-[1320px]">
          <div className="grid items-center gap-12 md:grid-cols-12 md:gap-16">
            <div className="ct-reveal relative md:col-span-5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] p-[1px] [background:linear-gradient(160deg,rgba(242,220,170,0.8),rgba(214,173,104,0.15)_40%,rgba(242,220,170,0.6))]">
                <div className="relative h-full w-full overflow-hidden rounded-[calc(2.5rem-1px)]">
                  <Image src={natal.imagem} alt={natal.imagemAlt} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-vinho/60 via-transparent to-transparent" />
                  {DEV && natal.imagemProvisoria && (
                    <span className="absolute bottom-4 left-4 rounded-full bg-black/60 px-3 py-1 text-[0.65rem] uppercase tracking-widest text-white">Imagem provisória</span>
                  )}
                </div>
              </div>
              <Sparkle className="twinkle absolute -right-3 -top-3 h-8 w-8 text-ouro-claro" />
              <Sparkle className="twinkle absolute -bottom-4 left-8 h-5 w-5 text-ouro" style={{ animationDelay: "1.4s" }} />
            </div>
            <div className="ct-reveal md:col-span-6 md:col-start-7">
              <p className="eyebrow mb-6 text-ouro">{natal.produto} · Natal</p>
              <h3 className="font-display text-[clamp(2.4rem,5vw,4.4rem)] font-[340] leading-[0.98]">
                Massa de cookie, <em className="text-ouro-claro">alma de panetone.</em>
              </h3>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-creme/75">{natal.descricao}</p>
              {!isPlaceholder(natal.aviso) && (
                <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-ouro/30 px-4 py-2 text-sm text-ouro-claro">
                  <Sparkle className="h-3 w-3" /> {natal.aviso}
                </p>
              )}
            </div>
          </div>

          {/* formulário de encomenda */}
          <form
            id={formId}
            className="mt-28 md:mt-40"
            aria-labelledby="encomenda-titulo"
            onSubmit={(e) => {
              e.preventDefault();
              window.open(whatsappLink(mensagem), "_blank", "noopener,noreferrer");
            }}
          >
            <div className="ct-reveal mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="eyebrow mb-4 text-ouro">Monte sua encomenda</p>
                <h3 id="encomenda-titulo" className="font-display text-[clamp(2.2rem,4.4vw,3.8rem)] font-[340] leading-none">
                  Sabores <span className="text-ouro">&</span> presentes
                </h3>
              </div>
              <p className="max-w-sm text-creme/60">Escolha as opções abaixo: a mensagem do pedido é montada automaticamente para o WhatsApp.</p>
            </div>

            <fieldset className="ct-reveal">
              <legend className="eyebrow mb-5 text-creme/70">1. Formato</legend>
              <div className="grid gap-4 md:grid-cols-2">
                {natal.presentes.map((s) => (
                  <OptionCard key={s.id} name="formato" value={s.nome} checked={formato === s.nome} onChange={setFormato} title={s.nome} desc={s.descricao} price={s.preco} priceText={s.precoTexto} icon={<GiftIcon className="h-8 w-8" />} />
                ))}
              </div>
            </fieldset>

            <fieldset className="ct-reveal mt-12" disabled={todosSabores}>
              <legend className="eyebrow mb-5 text-creme/70">2. Sabor {todosSabores && <span className="ml-2 normal-case tracking-normal text-ouro-claro">· a box já vem com os {natal.sabores.length} sabores</span>}</legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {natal.sabores.map((s) => (
                  <OptionCard key={s.id} name="sabor" value={s.nome} checked={sabor === s.nome} onChange={setSabor} title={s.nome} desc={s.descricao} price={s.preco} image={s.imagem} disabled={todosSabores} />
                ))}
              </div>
            </fieldset>

            <div className="ct-reveal mt-12 grid gap-10 rounded-[2rem] border border-ouro/20 bg-white/[0.03] p-6 backdrop-blur-sm md:grid-cols-2 md:p-10">
              <div className="grid gap-5">
                <p className="eyebrow text-creme/70">3. Detalhes</p>
                <div className="grid grid-cols-2 gap-4">
                  <label className="grid gap-2 text-sm text-creme/70">
                    Quantidade
                    <input type="number" min={1} max={500} inputMode="numeric" value={quantidade} onChange={(e) => setQuantidade(Math.max(1, Number(e.target.value) || 1))} className="rounded-2xl border border-ouro/25 bg-vinho/60 px-4 py-3 text-base text-creme outline-none transition focus:border-ouro" />
                  </label>
                  <label className="grid gap-2 text-sm text-creme/70">
                    Data desejada
                    <input type="date" onFocus={(e) => (e.currentTarget.min = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()))} value={data} onChange={(e) => setData(e.target.value)} className="rounded-2xl border border-ouro/25 bg-vinho/60 px-4 py-3 text-base text-creme outline-none transition [color-scheme:dark] focus:border-ouro" />
                  </label>
                </div>
                <fieldset className="grid gap-2">
                  <legend className="mb-2 text-sm text-creme/70">Receber como?</legend>
                  <div className="flex gap-2">
                    {(["Entrega", "Retirada"] as const).map((op) => (
                      <label key={op} className={`flex-1 cursor-pointer rounded-2xl border px-4 py-3 text-center transition ${entrega === op ? "border-ouro bg-ouro text-vinho" : "border-ouro/25 hover:border-ouro/60"}`}>
                        <input type="radio" name="entrega" value={op} checked={entrega === op} onChange={() => setEntrega(op)} className="sr-only" />
                        {op}
                      </label>
                    ))}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-creme/50">{site.contato.areaEntrega}</p>
                </fieldset>
                <label className="grid gap-2 text-sm text-creme/70">
                  Seu nome <span className="sr-only">(opcional)</span>
                  <input type="text" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Opcional" className="rounded-2xl border border-ouro/25 bg-vinho/60 px-4 py-3 text-base text-creme outline-none transition placeholder:text-creme/30 focus:border-ouro" />
                </label>
                <label className="grid gap-2 text-sm text-creme/70">
                  Mensagem para o cartão de presente
                  <textarea rows={3} maxLength={240} value={cartao} onChange={(e) => setCartao(e.target.value)} placeholder="Ex.: Feliz Natal! Com carinho, ..." className="resize-none rounded-2xl border border-ouro/25 bg-vinho/60 px-4 py-3 text-base text-creme outline-none transition placeholder:text-creme/30 focus:border-ouro" />
                </label>
              </div>

              <div className="flex flex-col">
                <p className="eyebrow mb-5 text-creme/70">Prévia da mensagem</p>
                <div className="relative flex-1 rounded-3xl bg-[#0b1410] p-5">
                  <div className="ml-auto max-w-[92%] whitespace-pre-line rounded-2xl rounded-tr-sm bg-[#1f4a3a] px-4 py-3 text-[0.92rem] leading-relaxed text-white/90 shadow-lg" aria-live="polite">
                    {mensagem.replace(/\*/g, "")}
                  </div>
                </div>
                <button type="submit" className="btn btn-gold mt-6 justify-center !py-4 text-base">
                  <WhatsAppIcon className="h-5 w-5" />
                  Encomende seu Cookietone
                </button>
                <p className="mt-3 text-center text-xs leading-relaxed text-creme/45">
                  Você revisa e envia a mensagem no WhatsApp. {site.contato.pagamento}.
                </p>
              </div>
            </div>
          </form>

          {/* boxes de cookies da edição de Natal */}
          {natal.boxes.length > 0 && (
            <div className="mt-28 md:mt-36" aria-labelledby="boxes-titulo">
              <div className="ct-reveal mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div>
                  <p className="eyebrow mb-4 text-ouro">Também no Natal</p>
                  <h3 id="boxes-titulo" className="font-display text-[clamp(2.2rem,4.4vw,3.8rem)] font-[340] leading-none">
                    Box <em className="text-ouro-claro">natalinas</em> de cookies
                  </h3>
                </div>
                <p className="max-w-sm text-creme/60">{natal.observacao}</p>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                {natal.boxes.map((b) => {
                  const comprar = (cls: string) => (
                    <div className={`items-center gap-4 ${cls}`}>
                      <span className="font-display text-2xl text-ouro-claro">{formatarPreco(b.preco)}</span>
                      <a href={whatsappLink(site.mensagens.boxNatal(b.nome))} target="_blank" rel="noopener noreferrer" className="btn btn-gold !px-5 !py-2.5 text-sm" aria-label={`Encomendar ${b.nome} pelo WhatsApp`}>
                        <WhatsAppIcon className="h-4 w-4" />
                        Encomendar
                      </a>
                    </div>
                  );
                  return (
                    <article key={b.id} className="ct-reveal rounded-[2rem] border border-ouro/20 bg-white/[0.03] p-5 md:p-7" aria-labelledby={`box-${b.id}`}>
                      <div className="flex gap-4 md:gap-7">
                        {b.imagem && (
                          <div className="relative aspect-[285/321] w-24 shrink-0 self-start overflow-hidden rounded-2xl md:w-36">
                            <Image src={b.imagem} alt={`${b.nome}: caixa de Natal com cookies`} fill sizes="144px" className="object-cover" />
                          </div>
                        )}
                        <div className="flex min-w-0 flex-col">
                          <h4 id={`box-${b.id}`} className="font-display text-[1.5rem] font-[380] leading-tight text-creme md:text-[1.7rem]">
                            {b.nome}
                          </h4>
                          <p className="mt-2 text-sm leading-relaxed text-creme/65">{b.descricao}</p>
                          {comprar("mt-auto hidden pt-4 md:flex")}
                        </div>
                      </div>
                      {comprar("mt-4 flex justify-between md:hidden")}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. retorno à identidade da marca */}
      <div className="ct-exit-wrap relative h-[30vh] md:h-[40vh]" aria-hidden>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#2a0c11_0%,#5a2a22_35%,#b98c6a_70%,#f6ede0_100%)]" />
      </div>
    </section>
  );
}
