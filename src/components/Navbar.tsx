"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

type Props = { campanhaAtiva: boolean };

export function Navbar({ campanhaAtiva }: Props) {
  const [compacto, setCompacto] = useState(false);
  const [aberto, setAberto] = useState(false);

  const links = [
    { href: "#inicio", label: "Início" },
    { href: "#cardapio", label: "Cardápio" },
    ...(campanhaAtiva ? [{ href: "#cookietone", label: "Cookietone", natal: true }] : []),
    { href: "#pedidos", label: "Pedidos" },
  ];

  useEffect(() => {
    const onScroll = () => setCompacto(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = aberto ? "hidden" : "";
    if (aberto) window.__lenis?.stop();
    else window.__lenis?.start();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 md:px-6 md:pt-5">
      <nav
        aria-label="Navegação principal"
        className={`flex w-full max-w-[1320px] items-center justify-between rounded-full border transition-all duration-700 ease-[var(--ease-out-expo)] ${
          compacto
            ? "border-white/40 bg-creme/75 py-2 pl-4 pr-2 shadow-[0_10px_40px_-20px_rgba(30,18,12,0.5)] backdrop-blur-xl md:pl-6"
            : "border-transparent bg-transparent py-3 pl-2 pr-1 md:pl-3"
        }`}
      >
        <a href="#inicio" className="relative block h-10 w-[74px] md:h-12 md:w-[88px]" aria-label="Beni Cookies — início">
          <Image src="/images/logo-beni.png" alt="Beni Cookies" fill sizes="88px" className="object-contain object-left" priority />
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="group relative rounded-full px-4 py-2 text-[0.92rem] font-medium text-chocolate/85 transition-colors hover:text-chocolate"
              >
                {l.label}
                {"natal" in l && l.natal && (
                  <span className="ml-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-ouro shadow-[0_0_10px_2px_rgba(214,173,104,0.8)]" aria-hidden />
                )}
                <span className="absolute inset-x-4 bottom-1 h-px origin-left scale-x-0 bg-current transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-x-100" />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-primary !px-4 !py-2.5 text-sm md:!px-5">
            <WhatsAppIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Fazer pedido</span>
            <span className="sm:hidden">Pedir</span>
          </a>
          <button
            type="button"
            className="relative grid h-11 w-11 place-items-center rounded-full bg-chocolate/5 md:hidden"
            aria-expanded={aberto}
            aria-controls="menu-mobile"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            onClick={() => setAberto((v) => !v)}
          >
            <span className={`absolute h-[1.5px] w-5 bg-chocolate transition-transform duration-500 ${aberto ? "rotate-45" : "-translate-y-1"}`} />
            <span className={`absolute h-[1.5px] w-5 bg-chocolate transition-transform duration-500 ${aberto ? "-rotate-45" : "translate-y-1"}`} />
          </button>
        </div>
      </nav>

      <div
        id="menu-mobile"
        className={`fixed inset-0 -z-10 flex flex-col justify-end bg-creme px-6 pb-12 pt-28 transition-[clip-path] duration-700 ease-[var(--ease-out-expo)] md:hidden ${
          aberto ? "[clip-path:circle(150%_at_90%_5%)]" : "pointer-events-none [clip-path:circle(0%_at_90%_5%)]"
        }`}
        aria-hidden={!aberto}
      >
        <ul className="space-y-1">
          {links.map((l, i) => (
            <li key={l.href} style={{ transitionDelay: aberto ? `${120 + i * 60}ms` : "0ms" }} className={`transition-all duration-700 ${aberto ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}>
              <a href={l.href} tabIndex={aberto ? 0 : -1} onClick={() => setAberto(false)} className="font-display block py-2 text-5xl text-chocolate">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-chocolate/60">Pedidos pelo WhatsApp · Beni Cookies</p>
      </div>
    </header>
  );
}
