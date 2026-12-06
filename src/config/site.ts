/**
 * ============================================================================
 *  CONFIGURAÇÃO DA BENI COOKIES — edite somente este arquivo.
 * ============================================================================
 *
 *  • Textos entre colchetes, como "[A DEFINIR]", são PLACEHOLDERS: substitua
 *    pelos dados reais antes de divulgar o site.
 *  • `preco: null` exibe "Valor sob consulta". Use número (ex.: 14.9) para exibir preço.
 *  • `disponibilidade: null` não exibe nenhum selo. Ex.: "Sob encomenda", "Esgotado".
 *  • Imagens marcadas como `provisoria: true` vieram de referências de terceiros:
 *    troque por fotos próprias (coloque em /public/images e altere o caminho).
 *  • Campanha de Natal: altere `natal.modo` para "ativo", "inativo" ou "auto"
 *    (no modo "auto" a seção aparece somente entre `inicio` e `fim`, sem precisar
 *    mexer no código). A variável de ambiente CAMPANHA_NATAL=ativo|inativo|auto
 *    tem prioridade sobre este arquivo.
 */

export type Produto = {
  id: string;
  nome: string;
  descricao: string;
  preco: number | null;
  imagem: string;
  imagemAlt: string;
  provisoria?: boolean;
  destaque?: boolean;
  disponibilidade: string | null;
  tags?: string[];
};

export type OpcaoNatal = {
  id: string;
  nome: string;
  descricao: string;
  preco: number | null;
};

export const site = {
  nome: "Beni Cookies",
  slogan: "Cookies estilo New York em Sarzedo",
  descricao:
    "Beni Cookies: os primeiros cookies estilo americano de Sarzedo (MG). Casquinha crocante, centro macio e recheios generosos. Peça pelo WhatsApp.",
  /** URL pública do site (usada em SEO e compartilhamento). */
  url: "https://www.benicookies.com.br", // [A DEFINIR: domínio real]
  locale: "pt_BR",

  contato: {
    /** Somente números, com DDI + DDD. Ex.: "5511999998888". Vazio = WhatsApp abre para escolher o contato. */
    whatsapp: "", // [A DEFINIR]
    whatsappExibicao: "[(00) 00000-0000]",
    instagram: "https://www.instagram.com/beniicookies/",
    instagramUsuario: "@beniicookies",
    email: "", // opcional
    cidade: "Sarzedo – MG",
    endereco: { rua: "Rua Vinte, 55", cidade: "Sarzedo", uf: "MG", cep: "32450-000" },
    areaEntrega: "[Bairros/regiões de entrega — a definir]",
    horario: "Terça a sábado · 9h às 18h",
    antecedencia: "[Antecedência mínima para encomendas — a definir]",
  },

  /** Outras redes sociais. Deixe `url` vazio para ocultar. */
  redes: [
    { nome: "Instagram", url: "https://www.instagram.com/beniicookies/" },
    { nome: "TikTok", url: "" },
    { nome: "iFood", url: "" },
  ],

  cardapio: [
    {
      id: "ninho-nutella",
      nome: "Ninho com Nutella",
      descricao: "Massa com blend de chocolate nobre, recheio cremoso de Ninho e Nutella pura.",
      preco: null, // [A DEFINIR]
      imagem: "/images/beni-ninho-nutella.webp",
      imagemAlt: "Cookie Beni partido ao meio mostrando recheio cremoso de Ninho e Nutella",
      destaque: true,
      disponibilidade: null,
      tags: ["Chocolate nobre", "Recheado"],
    },
    {
      id: "sabor-2",
      nome: "[Sabor 2 — a definir]",
      descricao: "[Descreva a massa, o recheio e a cobertura deste sabor.]",
      preco: null,
      imagem: "/images/provisorio-cookie-gotas.webp",
      imagemAlt: "Cookie com gotas de chocolate (imagem provisória)",
      provisoria: true,
      disponibilidade: null,
    },
    {
      id: "sabor-3",
      nome: "[Sabor 3 — a definir]",
      descricao: "[Descreva a massa, o recheio e a cobertura deste sabor.]",
      preco: null,
      imagem: "/images/provisorio-cookie-maos-quadrado.webp",
      imagemAlt: "Cookie recheado sendo partido (imagem provisória)",
      provisoria: true,
      disponibilidade: null,
    },
    {
      id: "sabor-4",
      nome: "[Sabor 4 — a definir]",
      descricao: "[Descreva a massa, o recheio e a cobertura deste sabor.]",
      preco: null,
      imagem: "/images/provisorio-cookie-render.webp",
      imagemAlt: "Pedaços de cookie com gotas de chocolate (imagem provisória)",
      provisoria: true,
      disponibilidade: null,
    },
  ] satisfies Produto[],

  natal: {
    /** "ativo" | "inativo" | "auto" (auto = exibe entre as datas abaixo). */
    modo: "auto" as "ativo" | "inativo" | "auto",
    inicio: "2026-11-01",
    fim: "2026-12-31",
    produto: "Cookietone",
    descricao:
      "A tradicional massa de cookie em formato de panetone, com chocolate nobre e recheio generoso.",
    imagem: "/images/provisorio-cookietone.webp",
    imagemAlt: "Cookietone inteiro em forminha decorada, com cobertura cremosa (imagem provisória)",
    imagemProvisoria: true,
    /** Foto da revelação com zoom (Cookietone cortado). */
    imagemAberto: "/images/cookietone-aberto.webp",
    imagemAbertoAlt: "Cookietone cortado ao meio em prato dourado, revelando o recheio cremoso",
    /** Prazo final para encomendas. Vazio = não exibe. */
    prazoEncomendas: "[Data limite para encomendas — a definir]",
    sabores: [
      { id: "ct-sabor-1", nome: "[Sabor 1 — a definir]", descricao: "[Recheio e cobertura]", preco: null },
      { id: "ct-sabor-2", nome: "[Sabor 2 — a definir]", descricao: "[Recheio e cobertura]", preco: null },
      { id: "ct-sabor-3", nome: "[Sabor 3 — a definir]", descricao: "[Recheio e cobertura]", preco: null },
    ] satisfies OpcaoNatal[],
    /** Formatos de presente (sugestões — confirme, edite ou remova). */
    presentes: [
      {
        id: "individual",
        nome: "Cookietone individual",
        descricao: "[Tamanho/peso e embalagem — a definir]",
        preco: null,
      },
      {
        id: "caixa-presente",
        nome: "Caixa presente",
        descricao: "[Quantidade, embalagem e cartão — a definir]",
        preco: null,
      },
      {
        id: "empresas",
        nome: "Presentes corporativos",
        descricao: "[Condições para pedidos em quantidade — a definir]",
        preco: null,
      },
    ] satisfies OpcaoNatal[],
  },

  /** Textos das mensagens enviadas pelo WhatsApp. */
  mensagens: {
    geral: "Olá, Beni Cookies! Gostaria de fazer um pedido. 🍪",
    produto: (nome: string, qtd: number) =>
      `Olá, Beni Cookies! Quero pedir:\n\n• ${qtd}x ${nome}\n\nPode me passar valores e disponibilidade? 🍪`,
    cookietoneRapido: "Olá, Beni Cookies! 🎄 Quero encomendar meu Cookietone. Pode me passar sabores, valores e prazos?",
  },
};

export type Site = typeof site;
