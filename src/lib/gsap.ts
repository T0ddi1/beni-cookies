"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  if (process.env.NODE_ENV === "development") Object.assign(window, { gsap, ScrollTrigger });
}

/**
 * O modo de movimento é decidido antes da pintura por um script no <head> (ver layout.tsx):
 * <html data-motion="reduce|full">. Respeita prefers-reduced-motion; `?motion=full` força animações (testes).
 */
export const prefersReducedMotion = () =>
  typeof document !== "undefined" && document.documentElement.dataset.motion === "reduce";

const full = () => !prefersReducedMotion();

/** Consultas usadas pelo gsap.matchMedia em todas as seções (vazias quando o movimento está reduzido). */
export const MQ = {
  get desktop() {
    return full() ? "(min-width: 768px)" : "(max-width: 0px)";
  },
  get mobile() {
    return full() ? "(max-width: 767px)" : "(max-width: 0px)";
  },
};

export { gsap, ScrollTrigger, useGSAP };
