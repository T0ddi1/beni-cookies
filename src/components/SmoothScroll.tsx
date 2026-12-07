"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

/** Aceleração e desaceleração suaves para a rolagem dos links do menu. */
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Rolagem suave (Lenis) sincronizada com o ScrollTrigger. */
export function SmoothScroll() {
  useEffect(() => {
    // destino de um clique em andamento: se o layout for recalculado no meio (fim do carregamento,
    // fontes), a rolagem é refeita para a posição nova da seção
    let pendente: { el: HTMLElement; ate: number } | null = null;

    const irPara = (el: HTMLElement, inicio = performance.now()) => {
      const lenis = window.__lenis;
      // menu do celular aberto: a rolagem fica parada e o Lenis é reativado ao fechar (o que
      // cancelaria uma rolagem já iniciada) → espera o menu fechar e só então rola
      if (lenis?.isStopped && performance.now() - inicio < 800) {
        window.setTimeout(() => irPara(el, inicio), 40);
        return;
      }
      // seções com introdução (ex.: Cookietone) definem onde a rolagem para, em alturas de tela
      const extra = Number(el.dataset.ancoraVh ?? 0) * window.innerHeight;
      const alvo = Math.max(0, el.getBoundingClientRect().top + window.scrollY + extra);
      if (lenis) {
        const distancia = Math.abs(alvo - lenis.scroll);
        const duration = Math.min(2.6, Math.max(1.1, 0.9 + distancia / 5200));
        pendente = { el, ate: performance.now() + duration * 1000 + 300 };
        lenis.scrollTo(alvo, { duration, easing: easeInOutCubic, force: true, onComplete: () => (pendente = null) });
      } else {
        window.scrollTo({ top: alvo, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    };
    const onRefresh = () => {
      if (pendente && performance.now() < pendente.ate) irPara(pendente.el);
    };
    ScrollTrigger.addEventListener("refresh", onRefresh);

    const onAnchor = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      e.preventDefault();
      irPara(el);
      // o endereço não ganha "#secao": reabrir ou compartilhar o link sempre começa no topo
      el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
    };
    document.addEventListener("click", onAnchor);

    if (prefersReducedMotion())
      return () => {
        document.removeEventListener("click", onAnchor);
        ScrollTrigger.removeEventListener("refresh", onRefresh);
      };

    // respectReducedMotion: false — com "reduzir movimento" ligado no sistema o Lenis deixaria
    // a rolagem e os cliques do menu instantâneos; o site usa sempre a experiência completa
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9, respectReducedMotion: false });
    window.__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // a página sempre abre no começo (link com "#secao", recarregar, voltar ao app no celular),
    // a não ser que o visitante já tenha começado a rolar
    let interagiu = false;
    const marcar = () => (interagiu = true);
    const opts = { passive: true, once: true } as const;
    window.addEventListener("wheel", marcar, opts);
    window.addEventListener("touchstart", marcar, opts);
    window.addEventListener("keydown", marcar, { once: true });
    const irAoTopo = () => {
      window.scrollTo(0, 0);
      lenis.scrollTo(0, { immediate: true, force: true });
      // o hero e as demais cenas vão direto ao estado inicial (sem "rebobinar" a animação)
      ScrollTrigger.refresh();
    };
    const topo = () => {
      if (interagiu || pendente) return;
      irAoTopo();
    };
    topo();
    // celular: ao reabrir uma aba que o navegador guardou congelada (bfcache), a página voltaria
    // onde estava (ex.: no fim da animação); reabrir sempre começa do início
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      pendente = null;
      irAoTopo();
    };
    window.addEventListener("pageshow", onPageShow);
    // recalcula gatilhos depois que fontes e imagens carregam
    const refresh = () => {
      if (!interagiu && !pendente) irAoTopo();
      else ScrollTrigger.refresh();
    };
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh);

    return () => {
      document.removeEventListener("click", onAnchor);
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      window.removeEventListener("load", refresh);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("wheel", marcar);
      window.removeEventListener("touchstart", marcar);
      window.removeEventListener("keydown", marcar);
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete window.__lenis;
    };
  }, []);
  return null;
}
