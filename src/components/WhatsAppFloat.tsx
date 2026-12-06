"use client";

import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

/** Botão flutuante: a mensagem muda quando o visitante está na seção do Cookietone. */
export function WhatsAppFloat() {
  const [visivel, setVisivel] = useState(false);
  const [natal, setNatal] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisivel(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const sec = document.getElementById("cookietone");
    let io: IntersectionObserver | undefined;
    if (sec) {
      io = new IntersectionObserver(([e]) => setNatal(e.isIntersecting), { rootMargin: "-40% 0px -40% 0px" });
      io.observe(sec);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  const href = whatsappLink(natal ? site.mensagens.cookietoneRapido : site.mensagens.geral);
  const label = natal ? "Encomendar Cookietone pelo WhatsApp" : "Fazer pedido pelo WhatsApp";

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={`group fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full py-2 pl-2 pr-2 text-white shadow-[0_20px_40px_-12px_rgba(0,0,0,0.45)] transition-all duration-700 ease-[var(--ease-out-expo)] md:bottom-8 md:right-8 ${
        natal ? "bg-[linear-gradient(135deg,#d6ad68,#9c6a2c)]" : "bg-[#1f9d55]"
      } ${visivel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}
    >
      <span className="relative grid h-12 w-12 place-items-center rounded-full bg-white/15">
        <span className="absolute inset-0 rounded-full bg-white/30 animado:animate-[pulse-ring_2.4s_ease-out_infinite]" aria-hidden />
        <WhatsAppIcon className="relative h-6 w-6" />
      </span>
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold transition-[max-width,padding] duration-700 ease-[var(--ease-out-expo)] group-hover:max-w-[220px] group-hover:pr-3 group-focus-visible:max-w-[220px] group-focus-visible:pr-3">
        {natal ? "Encomendar Cookietone" : "Pedir agora"}
      </span>
    </a>
  );
}
