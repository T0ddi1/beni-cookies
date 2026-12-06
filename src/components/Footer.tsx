import Image from "next/image";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { InstagramIcon, WhatsAppIcon } from "./icons";

export function Footer({ campanhaAtiva, ano }: { campanhaAtiva: boolean; ano: number }) {
  const c = site.contato;
  const redes = site.redes.filter((r) => r.url);
  return (
    <footer className="relative bg-cacau px-6 pb-10 pt-20 text-creme/80 md:px-10" aria-labelledby="rodape-titulo">
      <h2 id="rodape-titulo" className="sr-only">
        Rodapé
      </h2>
      <div className="mx-auto grid max-w-[1320px] gap-12 md:grid-cols-12">
        <div className="md:col-span-4">
          <Image src="/images/logo-beni-creme.png" alt="Beni Cookies" width={132} height={80} className="h-auto w-[132px]" />
          <p className="mt-6 max-w-xs text-sm leading-relaxed text-creme/60">{site.slogan}. Pedidos pelo WhatsApp.</p>
        </div>
        <nav aria-label="Rodapé" className="md:col-span-2">
          <p className="eyebrow mb-4 text-creme/40">Navegue</p>
          <ul className="space-y-2">
            <li><a className="hover:text-creme" href="#inicio">Início</a></li>
            <li><a className="hover:text-creme" href="#cardapio">Cardápio</a></li>
            {campanhaAtiva && <li><a className="hover:text-creme" href="#cookietone">Cookietone</a></li>}
            <li><a className="hover:text-creme" href="#pedidos">Pedidos</a></li>
          </ul>
        </nav>
        <div className="md:col-span-3">
          <p className="eyebrow mb-4 text-creme/40">Contato</p>
          <ul className="space-y-2">
            <li>
              <a className="inline-flex items-center gap-2 hover:text-creme" href={whatsappLink()} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="h-4 w-4" /> {c.whatsappExibicao}
              </a>
            </li>
            <li>
              {c.instagram ? (
                <a className="inline-flex items-center gap-2 hover:text-creme" href={c.instagram} target="_blank" rel="noopener noreferrer">
                  <InstagramIcon className="h-4 w-4" /> {c.instagramUsuario}
                </a>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <InstagramIcon className="h-4 w-4" /> {c.instagramUsuario}
                </span>
              )}
            </li>
            {c.email && (
              <li>
                <a className="hover:text-creme" href={`mailto:${c.email}`}>{c.email}</a>
              </li>
            )}
            <li className="text-creme/60">
              {c.endereco.rua} · {c.endereco.bairro}
              <br />
              {c.endereco.cidade} – {c.endereco.uf}, {c.endereco.cep}
            </li>
            <li className="text-creme/60">{c.horario}</li>
          </ul>
        </div>
        <div className="md:col-span-3">
          <p className="eyebrow mb-4 text-creme/40">Redes</p>
          {redes.length ? (
            <ul className="space-y-2">
              {redes.map((r) => (
                <li key={r.nome}>
                  <a className="hover:text-creme" href={r.url} target="_blank" rel="noopener noreferrer">{r.nome}</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-creme/50">[Links das redes sociais — a definir]</p>
          )}
        </div>
      </div>
      <div className="mx-auto mt-16 flex max-w-[1320px] flex-col justify-between gap-3 border-t border-creme/10 pt-6 text-xs text-creme/40 md:flex-row">
        <p>© {ano} {site.nome}. Todos os direitos reservados.</p>
        <p>Feito com carinho (e muito chocolate).</p>
      </div>
    </footer>
  );
}
