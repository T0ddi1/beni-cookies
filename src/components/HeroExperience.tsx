"use client";

import { useRef } from "react";
import { preload } from "react-dom";
import { Damped, FrameSequence } from "@/lib/frame-sequence";
import { FRAMES_VERSION } from "@/lib/frames-version";
import { gsap, MQ, prefersReducedMotion, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { whatsappLink } from "@/lib/whatsapp";
import { ArrowDown, ArrowIcon, WhatsAppIcon } from "./icons";

/** Quadros renderizados (CGI) em public/frames/cookie/{desktop,mobile}. */
const FRAMES = 239; // 2× os 120 originais: os quadros pares são os mesmos, os ímpares ficam entre eles
const V = `?v=${FRAMES_VERSION}`;

/** Momentos da narrativa, em progresso 0..1 da cena (iguais aos da timeline do render). */
const CAPTIONS = [
  { n: "01", label: "A massa", title: "Blend de chocolate nobre", from: 0.29, to: 0.42, side: "left" },
  { n: "02", label: "O recheio", title: "Creme de Ninho", from: 0.45, to: 0.58, side: "right" },
  { n: "03", label: "O toque final", title: "Nutella pura", from: 0.61, to: 0.79, side: "left" },
] as const;

export function HeroExperience() {
  // primeiro quadro de cada conjunto entra cedo na fila de rede
  preload(`/frames/cookie/desktop/001.webp${V}`, { as: "image", media: "(min-width: 768px)", fetchPriority: "high" });
  preload(`/frames/cookie/mobile/001.webp${V}`, { as: "image", media: "(max-width: 767px)", fetchPriority: "high" });
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const reduced = prefersReducedMotion();

      // entrada do hero
      if (!reduced) {
        gsap.from(q(".hero-in"), { yPercent: 110, opacity: 0, duration: 1.4, ease: "expo.out", stagger: 0.08, delay: 0.15 });
        gsap.from(q(".hero-fade"), { y: 24, opacity: 0, duration: 1.2, ease: "power3.out", stagger: 0.1, delay: 0.6 });
        gsap.from(q(".hero-stage-inner"), { scale: 0.94, opacity: 0, duration: 1.8, ease: "expo.out", delay: 0.2 });
      }

      const mm = gsap.matchMedia();
      mm.add({ desktop: MQ.desktop, mobile: MQ.mobile }, (ctx) => {
        const desktop = Boolean(ctx.conditions?.desktop);
        // celular: o cookie inteiro (início) e a composição final cabem no espaço livre entre o
        // menu e o texto, em qualquer altura de tela (recalculado a cada refresh/resize)
        const fit = { y0: 0, s0: 1, yF: 0, sF: 1.22, yM: 0 };
        const medir = () => {
          const sec = root.current!;
          const H = sec.clientHeight;
          const Hc = (window.innerWidth * 1000) / 760; // canvas mobile: 100vw, quadro 760×1000
          // menu no topo (o menu compacto, depois de rolar, é mais baixo: usar sempre a altura maior)
          const topo = Math.max(document.querySelector("header nav")?.getBoundingClientRect().bottom ?? 0, 82) + 8;
          const texto = (q(".hero-copy-box")[0] as HTMLElement | undefined)?.offsetTop ?? H * 0.55;
          const final = (q(".hero-final")[0] as HTMLElement | undefined)?.offsetTop ?? H * 0.7;
          // caixa do cookie dentro do quadro (medida nos quadros renderizados): inteiro e final
          const caber = (base: number, alturaRel: number, centroRel: number, sMax: number) => {
            const s = Math.max(0.55, Math.min(sMax, (base - topo) / (alturaRel * Hc)));
            const y = (topo + base) / 2 - H / 2 - s * (centroRel - 0.5) * Hc;
            return [y, s] as const;
          };
          [fit.y0, fit.s0] = caber(texto - 14, 0.49, 0.523, 1.12);
          [fit.yF, fit.sF] = caber(final - 12, 0.437, 0.528, 1.22);
          fit.yM = -0.05 * H;
        };
        if (!desktop) medir();
        const seq = new FrameSequence(canvas.current!, { basePath: "/frames/cookie", count: FRAMES, version: FRAMES_VERSION });
        void seq.load().then(() => seq.render(director.value));

        // timeline central e determinística: tudo deriva do mesmo progresso (0..1)
        const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        tl.fromTo(
          q(".hero-stage"),
          desktop ? { xPercent: 22, yPercent: 1, scale: 0.98 } : { y: () => fit.y0, scale: () => fit.s0 },
          desktop
            ? { xPercent: 0, yPercent: -1, scale: 1, duration: 0.24, ease: "power2.inOut" }
            : { y: () => fit.yM, scale: 1.1, duration: 0.24, ease: "power2.inOut" },
          0,
        );
        tl.to(q(".hero-copy"), { yPercent: -10, autoAlpha: 0, duration: 0.11, ease: "power1.in" }, 0.01);
        tl.to(q(".hero-hint"), { autoAlpha: 0, duration: 0.04 }, 0);
        tl.to(q(".hero-shadow"), { opacity: 0, scaleX: 1.25, duration: 0.16 }, 0.02);
        tl.to(q(".hero-glow"), { opacity: 0, duration: 0.2 }, 0.06);
        tl.fromTo(q(".hero-warm"), { opacity: 0 }, { opacity: 0.85, duration: 0.11, ease: "power1.in" }, 0.03);
        tl.fromTo(q(".hero-dark"), { opacity: 0 }, { opacity: 1, duration: 0.24, ease: "power1.inOut" }, 0.08);
        tl.fromTo(q(".hero-vignette"), { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.1);
        tl.fromTo(q(".hero-spot"), { opacity: 0, scale: 0.75 }, { opacity: 1, scale: 1, duration: 0.3, ease: "power1.out" }, 0.16);
        tl.to(q(".hero-spot"), { scale: 1.18, opacity: 0.85, duration: 0.5 }, 0.46);
        CAPTIONS.forEach((c, i) => {
          const el = q(".hero-cap")[i];
          tl.fromTo(el, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.035, ease: "power2.out" }, c.from);
          tl.to(el, { autoAlpha: 0, y: -30, duration: 0.03, ease: "power1.in" }, c.to - 0.03);
        });
        tl.to(
          q(".hero-stage"),
          desktop ? { yPercent: -2.5, scale: 0.9, duration: 0.12, ease: "power1.inOut" } : { y: () => fit.yF, scale: () => fit.sF, duration: 0.12, ease: "power1.inOut" },
          0.86,
        );
        tl.fromTo(q(".hero-final"), { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: "power2.out" }, 0.88);
        tl.set({}, {}, 1); // duração total = 1 (progresso da cena)

        const director = new Damped((p) => {
          tl.progress(p);
          seq.render(p);
        }, desktop ? 16 : 10);
        director.set(0, true);

        const st = ScrollTrigger.create({
          trigger: root.current,
          start: "top top",
          end: desktop ? "+=400%" : "+=330%",
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => director.set(self.progress),
          onRefresh: (self) => {
            if (!desktop) {
              medir();
              // volta ao estado inicial ANTES de invalidar: senão, se o refresh acontecer com a cena
              // adiantada (ex.: página que abriu no fim e saltou para o topo), as etapas gravam o
              // estado final como ponto de partida e o cookie fica "preso" no fim da animação
              tl.progress(0);
              tl.invalidate();
            }
            director.set(self.progress, true);
          },
        });

        // paralaxe sutil com o mouse (somente ponteiro fino)
        let offPointer = () => {};
        if (desktop && window.matchMedia("(pointer: fine)").matches) {
          const px = gsap.quickTo(q(".hero-parallax"), "x", { duration: 1.1, ease: "power3.out" });
          const py = gsap.quickTo(q(".hero-parallax"), "y", { duration: 1.1, ease: "power3.out" });
          const gx = gsap.quickTo(q(".hero-spot-wrap"), "x", { duration: 1.4, ease: "power3.out" });
          const gy = gsap.quickTo(q(".hero-spot-wrap"), "y", { duration: 1.4, ease: "power3.out" });
          const onMove = (e: PointerEvent) => {
            const nx = e.clientX / window.innerWidth - 0.5;
            const ny = e.clientY / window.innerHeight - 0.5;
            px(nx * 14);
            py(ny * 10);
            gx(nx * -26);
            gy(ny * -18);
          };
          window.addEventListener("pointermove", onMove, { passive: true });
          offPointer = () => window.removeEventListener("pointermove", onMove);
        }

        return () => {
          offPointer();
          st.kill();
          director.destroy();
          tl.kill();
          seq.destroy();
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="inicio" aria-labelledby="hero-titulo" className="relative z-0 h-[100svh] min-h-[600px] overflow-hidden bg-creme grain">
      {/* luz ambiente: estúdio claro -> cena escura com profundidade */}
      <div aria-hidden className="hero-glow pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_72%_50%,rgba(224,173,115,0.5),transparent_70%),radial-gradient(40%_40%_at_10%_90%,rgba(192,129,63,0.16),transparent_70%)] reduzido:hidden" />
      <div aria-hidden className="hero-warm pointer-events-none absolute inset-0 bg-[radial-gradient(80%_70%_at_55%_48%,#c98a4c_0%,#9a5a2c_60%,#6e3d1e_100%)] opacity-0" />
      <div aria-hidden className="hero-dark pointer-events-none absolute inset-0 bg-[radial-gradient(75%_65%_at_50%_46%,#3a2217_0%,#21130c_48%,#120a06_100%)] opacity-0" />
      <div aria-hidden className="hero-spot-wrap pointer-events-none absolute inset-0">
        <div className="hero-spot absolute left-1/2 top-[46%] h-[110vmin] w-[140vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(214,140,70,0.34),rgba(140,72,32,0.14)_55%,transparent)] opacity-0" />
      </div>

      {/* palco do cookie: um único canvas persistente do início ao fim */}
      <div className="hero-stage absolute inset-0 flex items-center justify-center will-change-transform reduzido:-translate-y-[19%] md:reduzido:translate-x-[18%] md:reduzido:translate-y-0 md:reduzido:scale-[0.78]">
        <div className="hero-parallax relative">
          <div className="hero-stage-inner relative aspect-[760/1000] w-[100vw] shrink-0 md:aspect-[1440/990] md:w-[min(92vw,122vh)]">
            <div aria-hidden className="hero-shadow pointer-events-none absolute left-1/2 top-[71%] h-[9%] w-[62%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(58,33,22,0.32),rgba(58,33,22,0.12)_55%,transparent)] blur-md md:top-[86%] md:w-[40%] reduzido:hidden" />
            <canvas
              ref={canvas}
              className="motion-only absolute inset-0 h-full w-full"
              role="img"
              aria-label="Cookie Beni se partindo ao meio: a massa se rompe, o creme de Ninho e a Nutella se esticam entre as metades"
            />
            {/* movimento reduzido: quadro estático da composição final */}
            <picture className="reduced-only absolute inset-0">
              <source media="(max-width: 767px)" srcSet={`/frames/cookie/poster-aberto-mobile.webp${V}`} />
              <img
                src={`/frames/cookie/poster-aberto.webp${V}`}
                alt="Cookie Beni aberto ao meio, com creme de Ninho e Nutella se esticando entre as metades"
                className="h-full w-full object-contain"
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>
        </div>
      </div>
      <div aria-hidden className="hero-vignette pointer-events-none absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_48%,transparent_55%,rgba(8,4,2,0.55))] opacity-0" />

      {/* texto principal */}
      <div className="hero-copy relative z-10 mx-auto flex h-full max-w-[1320px] flex-col justify-end px-6 pb-14 md:justify-center md:px-10 md:pb-0 baixo:pb-8">
        <div className="hero-copy-box max-w-[600px]">
          <p className="hero-fade eyebrow mb-4 flex items-center gap-3 text-marca md:mb-6 baixo:mb-3">
            <span className="h-px w-10 shrink-0 bg-current" aria-hidden />
            <span>
              <span className="max-sm:hidden">Cookies estilo</span>
              <span className="sm:hidden">Estilo</span> New York · Sarzedo
            </span>
          </p>
          <h1 id="hero-titulo" className="font-display text-[clamp(2.6rem,7.4vw,6.4rem)] font-[380] leading-[0.92] text-chocolate baixo:text-[2.35rem]">
            <span className="line-mask">
              <span className="hero-in">Parta ao meio.</span>
            </span>
            <span className="line-mask">
              <span className="hero-in">
                <em className="text-marca">Renda-se</em> ao
              </span>
            </span>
            <span className="line-mask">
              <span className="hero-in">recheio.</span>
            </span>
          </h1>
          <p className="hero-fade mt-5 max-w-[440px] text-[0.98rem] leading-relaxed text-chocolate/75 md:mt-6 md:text-lg baixo:mt-3 baixo:text-[0.9rem] baixo:leading-snug">
            Crocantes por fora, absurdamente úmidos e macios por dentro. Escolha seu sabor e peça direto pelo WhatsApp.
          </p>
          <div className="hero-fade mt-7 flex flex-wrap items-center gap-3 md:mt-8 baixo:mt-5">
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-primary max-sm:!px-5">
              <WhatsAppIcon className="h-5 w-5" />
              <span className="max-sm:hidden">Fazer meu pedido</span>
              <span className="sm:hidden">Pedir agora</span>
            </a>
            <a href="#cardapio" className="btn btn-ghost text-chocolate max-sm:!px-5">
              <span className="max-sm:hidden">Ver cardápio</span>
              <span className="sm:hidden">Cardápio</span>
              <ArrowIcon className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      <div className="hero-hint hero-fade absolute bottom-6 right-6 z-10 hidden items-center gap-3 text-xs uppercase tracking-[0.3em] text-chocolate/60 md:flex reduzido:!hidden">
        Role para abrir
        <span className="grid h-10 w-10 place-items-center rounded-full border border-chocolate/20">
          <ArrowDown className="h-4 w-4 animate-bounce" />
        </span>
      </div>

      {/* legendas da narrativa (nunca sobre o produto) */}
      <div className="motion-only pointer-events-none absolute inset-0 z-10 mx-auto max-w-[1320px] px-6 md:px-10">
        {CAPTIONS.map((c) => (
          <div
            key={c.n}
            className={`hero-cap invisible absolute bottom-[7%] left-6 right-6 text-center opacity-0 md:bottom-[8%] md:w-[280px] md:text-left ${
              c.side === "left" ? "md:left-10 md:right-auto" : "md:left-auto md:right-10 md:text-right"
            }`}
          >
            <p className="eyebrow text-caramelo-claro">
              {c.n} — {c.label}
            </p>
            <p className="font-display mt-3 text-[clamp(1.6rem,3vw,2.6rem)] font-[350] leading-[1.02] text-creme">{c.title}</p>
          </div>
        ))}
        <div className="hero-final invisible absolute inset-x-6 bottom-[10%] text-center opacity-0 md:bottom-[11%]">
          <p className="font-display text-[clamp(2rem,4.6vw,4rem)] font-[350] leading-none text-creme">
            Por dentro, é <em className="text-caramelo-claro">outra história.</em>
          </p>
          <div className="pointer-events-auto mt-6 flex flex-wrap items-center justify-center gap-3">
            <a href="#cardapio" className="btn btn-gold">
              Escolher meu sabor
              <ArrowIcon className="h-4 w-4" />
            </a>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-ghost text-creme max-sm:!hidden">
              <WhatsAppIcon className="h-5 w-5" />
              Pedir agora
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
