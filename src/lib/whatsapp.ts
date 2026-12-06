import { site } from "@/config/site";

/** Monta o link do WhatsApp com mensagem pré-preenchida. */
export function whatsappLink(mensagem: string = site.mensagens.geral): string {
  const numero = site.contato.whatsapp.replace(/\D/g, "");
  const texto = encodeURIComponent(mensagem);
  return numero ? `https://wa.me/${numero}?text=${texto}` : `https://wa.me/?text=${texto}`;
}

export function formatarPreco(preco: number | null): string {
  if (preco === null) return "Valor sob consulta";
  return preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function isPlaceholder(texto: string | null | undefined): boolean {
  return !texto || /^\[.*\]$/.test(texto.trim());
}

export type PedidoCookietone = {
  sabor: string;
  formato: string;
  quantidade: number;
  data?: string;
  entrega: "Entrega" | "Retirada";
  nome?: string;
  cartao?: string;
};

export function mensagemCookietone(p: PedidoCookietone): string {
  const linhas = [
    "Olá, Beni Cookies! 🎄",
    "Quero encomendar meu *Cookietone*:",
    "",
    ...(p.sabor ? [`• Sabor: ${p.sabor}`] : []),
    `• Formato: ${p.formato}`,
    `• Quantidade: ${p.quantidade}`,
    `• ${p.entrega}${p.data ? ` em ${formatarData(p.data)}` : ""}`,
  ];
  if (p.cartao?.trim()) linhas.push(`• Mensagem para o cartão: "${p.cartao.trim()}"`);
  if (p.nome?.trim()) linhas.push("", `Meu nome: ${p.nome.trim()}`);
  linhas.push("", "Pode me confirmar a disponibilidade? ✨");
  return linhas.join("\n");
}

function formatarData(iso: string): string {
  const [a, m, d] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}
