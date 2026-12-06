/**
 * ============================================================================
 *  CONFIGURAÇÃO DA BENI COOKIES — edite somente este arquivo.
 * ============================================================================
 *
 *  • Textos entre colchetes, como "[A DEFINIR]", são PLACEHOLDERS: substitua
 *    pelos dados reais antes de divulgar o site.
 *  • `preco: null` exibe "Valor sob consulta". Use número (ex.: 14.9) para exibir preço.
 *  • `disponibilidade: null` não exibe nenhum selo. Ex.: "Sob encomenda", "Esgotado".
 *  • Fotos: /public/images/produtos (cardápio) e /public/images/natal (Natal 2026).
 *    Para trocar, substitua o arquivo ou altere o caminho.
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
  /** Texto no lugar do preço (ex.: "Conforme o sabor"). */
  precoTexto?: string;
  imagem?: string;
  /** Formato que já inclui todos os sabores (a escolha de sabor fica desativada). */
  todosSabores?: boolean;
};

export type Combo = {
  id: string;
  nome: string;
  descricao: string;
  itens: string[];
  preco: number | null;
  /** Preço comprando separado (aparece riscado). */
  precoDe?: number;
  /** Fotos dos cookies do combo (miniaturas). */
  fotos: string[];
};

export const site = {
  nome: "Beni Cookies",
  slogan: "Cookies estilo New York em Sarzedo",
  descricao:
    "Beni Cookies: cookies estilo New York em Sarzedo (MG). Crocantes por fora, absurdamente úmidos e macios por dentro, com recheios generosos. Peça pelo WhatsApp.",
  /** URL pública do site (usada em SEO e compartilhamento). */
  url: "https://www.benicookies.com.br", // [A DEFINIR: domínio real]
  locale: "pt_BR",

  contato: {
    /** Somente números, com DDI + DDD. */
    whatsapp: "5531999656135",
    whatsappExibicao: "(31) 99965-6135",
    instagram: "https://www.instagram.com/beniicookies/",
    instagramUsuario: "@beniicookies",
    email: "", // opcional
    cidade: "Sarzedo – MG",
    endereco: { rua: "Rua Vinte, 55", bairro: "Santa Rosa", cidade: "Sarzedo", uf: "MG", cep: "32450-000" },
    areaEntrega: "Retirada no ateliê, em horário combinado. Entregas sob consulta, com taxa conforme a região.",
    horario: "Pedidos pelo WhatsApp · retirada em horário combinado",
    antecedencia: "Cookies e cookietones: no mínimo 3 dias. Boxes: 7 dias.",
    pagamento: "PIX, débito e crédito · pedido confirmado com sinal de 50%",
  },

  /** Outras redes sociais. Deixe `url` vazio para ocultar. */
  redes: [
    { nome: "Instagram", url: "https://www.instagram.com/beniicookies/" },
    { nome: "TikTok", url: "" },
    { nome: "iFood", url: "" },
  ],

  /** Cardápio do catálogo do WhatsApp (preços por unidade). */
  cardapio: [
    {
      id: "kinder-cremoso",
      nome: "Kinder Cremoso",
      descricao:
        "Nosso campeão de vendas! Massa com chocolate ao leite e chocolate branco e recheio de Kinder com pedacinhos do próprio Kinder Bueno.",
      preco: 17,
      imagem: "/images/produtos/kinder-cremoso.webp",
      imagemAlt: "Cookie Kinder Cremoso partido ao meio, com recheio cremoso de Kinder e pedaços de Kinder Bueno",
      destaque: true,
      disponibilidade: null,
      tags: ["Campeão de vendas", "Kinder Bueno"],
    },
    {
      id: "nuteninho",
      nome: "Nuteninho",
      descricao: "Massa com blend de chocolate nobre, recheio cremoso de Ninho e Nutella pura.",
      preco: 16,
      imagem: "/images/produtos/nuteninho.webp",
      imagemAlt: "Cookie Nuteninho partido ao meio, com recheio de Ninho e Nutella",
      disponibilidade: null,
    },
    {
      id: "red-ninho",
      nome: "Red Ninho",
      descricao: "Massa vermelha com cacau 100%, chocolate branco e recheio cremoso e equilibrado de leite Ninho.",
      preco: 14.5,
      imagem: "/images/produtos/red-ninho.webp",
      imagemAlt: "Cookie Red Ninho de massa vermelha partido ao meio, com recheio branco de Ninho",
      disponibilidade: null,
    },
    {
      id: "black-cream",
      nome: "Black Cream",
      descricao:
        "Releitura do Oreo: massa com cacau black, chocolate branco e recheio de ganache de chocolate branco com pedaços de biscoito black.",
      preco: 17,
      imagem: "/images/produtos/black-cream.webp",
      imagemAlt: "Cookie Black Cream de massa escura com recheio de ganache branca escorrendo",
      disponibilidade: null,
    },
    {
      id: "pistache",
      nome: "Pistache",
      descricao: "Nosso sabor premium: cookie com recheio de brigadeiro de pistache e chocolate branco.",
      preco: 19,
      imagem: "/images/produtos/pistache.webp",
      imagemAlt: "Cookie de pistache partido ao meio, com recheio de brigadeiro de pistache e pistaches inteiros",
      disponibilidade: null,
      tags: ["Premium"],
    },
    {
      id: "tradicional",
      nome: "Tradicional",
      descricao: "Massa amanteigada tradicional, com gotas de chocolate nobre.",
      // preço deduzido do combo do catálogo (R$ 61 cheio − Kinder − Red Ninho − Nuteninho): confirme
      preco: 13.5,
      imagem: "/images/produtos/tradicional-mao.webp",
      imagemAlt: "Cookie tradicional com gotas de chocolate na palma da mão",
      disponibilidade: null,
    },
  ] satisfies Produto[],

  /** Combos do catálogo do WhatsApp. */
  combos: [
    {
      id: "combo-4",
      nome: "Combo dos 4 mais pedidos",
      descricao: "Quatro sabores irresistíveis, um preço especial.",
      itens: ["Kinder Cremoso", "Red Ninho", "Nuteninho", "Tradicional"],
      preco: 57,
      precoDe: 61,
      fotos: ["/images/produtos/kinder-cremoso-q.webp", "/images/produtos/red-ninho.webp", "/images/produtos/nuteninho.webp", "/images/produtos/tradicional-mao.webp"],
    },
    {
      id: "combo-premium",
      nome: "Combo Premium",
      descricao: "5 cookies, incluindo o nosso sabor premium (Pistache), por um valor especial.",
      itens: ["Kinder Cremoso", "Red Ninho", "Nuteninho", "Tradicional", "Pistache"],
      preco: 73,
      precoDe: 77,
      fotos: [
        "/images/produtos/kinder-cremoso-q.webp",
        "/images/produtos/red-ninho.webp",
        "/images/produtos/nuteninho.webp",
        "/images/produtos/tradicional-mao.webp",
        "/images/produtos/pistache.webp",
      ],
    },
    {
      id: "combo-8",
      nome: "Combo 8 Maravilha",
      descricao: "Compre 7 cookies e ganhe o 8º de presente.",
      itens: ["7 cookies à sua escolha", "+1 de presente"],
      preco: null,
      fotos: ["/images/produtos/combo-8-maravilha.webp"],
    },
  ] satisfies Combo[],

  natal: {
    /** "ativo" | "inativo" | "auto" (auto = exibe entre as datas abaixo). */
    modo: "auto" as "ativo" | "inativo" | "auto",
    inicio: "2026-11-01",
    fim: "2026-12-31",
    produto: "Cookietone",
    descricao:
      "Massa amanteigada de cookie em formato de panetone, com gotas de chocolate nobre e recheio generoso. Cerca de 230 g, em cinco sabores.",
    imagem: "/images/natal/box-natalina.webp",
    imagemAlt: "Box natalina dourada com os cinco sabores de cookietone",
    imagemProvisoria: false,
    /** Foto da revelação com zoom (Cookietone cortado). */
    imagemAberto: "/images/cookietone-aberto.webp",
    imagemAbertoAlt: "Cookietone cortado ao meio em prato dourado, revelando o recheio cremoso",
    /** Aviso exibido em destaque (antecedência). Vazio = não exibe. */
    aviso: "Encomende com 3 dias de antecedência (boxes: 7 dias)",
    sabores: [
      {
        id: "ct-redninho",
        nome: "RedNinho",
        descricao: "Massa amanteigada vermelha com cacau em pó, gotas de chocolate nobre branco e recheio de brigadeiro de Ninho.",
        preco: 38.9,
        imagem: "/images/natal/cookietone-redninho.webp",
      },
      {
        id: "ct-kinder",
        nome: "Kinder",
        descricao: "Novidade 2026! Massa amanteigada com gotas de chocolate nobre branco e ao leite, recheio cremoso de Kinder Bueno.",
        preco: 39.9,
        imagem: "/images/natal/cookietone-kinder.webp",
      },
      {
        id: "ct-ninho-nutella",
        nome: "Ninho com Nutella",
        descricao: "Massa amanteigada com gotas de chocolate nobre e recheio de brigadeiro de Ninho e Nutella pura.",
        preco: 39.9,
        imagem: "/images/natal/cookietone-ninho-nutella.webp",
      },
      {
        id: "ct-ovomaltine",
        nome: "Ovomaltine",
        descricao: "Massa amanteigada com gotas de chocolate nobre ao leite e recheio de Ovomaltine crocante.",
        preco: 41.9,
        imagem: "/images/natal/cookietone-ovomaltine.webp",
      },
      {
        id: "ct-pistache",
        nome: "Pistache",
        descricao: "Massa amanteigada com gotas de chocolate nobre e recheio cremoso de pistache.",
        preco: 42.9,
        imagem: "/images/natal/cookietone-pistache.webp",
      },
    ] satisfies OpcaoNatal[],
    /** Formatos do Cookietone. */
    presentes: [
      {
        id: "individual",
        nome: "Cookietone individual",
        descricao: "Cerca de 230 g, em embalagem com tema natalino.",
        preco: null,
        precoTexto: "Conforme o sabor",
      },
      {
        id: "box-natalina",
        nome: "Box natalina",
        descricao: "Os cinco sabores de cookietone numa caixa para presentear: Kinder, RedNinho, Ninho com Nutella, Pistache e Ovomaltine. Cerca de 1 kg.",
        preco: 185,
        todosSabores: true,
      },
    ] satisfies OpcaoNatal[],
    /** Boxes de cookies da edição de Natal. */
    boxes: [
      {
        id: "box-favoritos",
        nome: "Box Favoritos",
        descricao: "Os mais pedidos da casa: Tradicional, Nuteninho, Redninho e Kinder, em embalagem especial para presentear.",
        preco: 59.9,
        imagem: "/images/natal/box-favoritos.webp",
      },
      {
        id: "box-premium",
        nome: "Box Premium",
        descricao: "Uma composição premium para surpreender: Nuteninho, Kinder, Black Alpino e Pistache.",
        preco: 68.9,
        imagem: "/images/natal/box-premium.webp",
      },
    ] satisfies OpcaoNatal[],
    observacao:
      "Nesta edição de Natal, os cookies vão em embalagem individual com tema natalino. As embalagens estão sujeitas à disponibilidade: se faltar alguma, ela é trocada por outra semelhante, com o mesmo cuidado.",
  },

  /** Textos das mensagens enviadas pelo WhatsApp. */
  mensagens: {
    geral: "Olá, Beni Cookies! Gostaria de fazer um pedido. 🍪",
    produto: (nome: string, qtd: number) =>
      `Olá, Beni Cookies! Quero pedir:\n\n• ${qtd}x ${nome}\n\nPode me confirmar a disponibilidade e a data? 🍪`,
    combo: (nome: string) => `Olá, Beni Cookies! Quero o *${nome}*. 🍪\n\nPode me confirmar a disponibilidade e a data?`,
    boxNatal: (nome: string) => `Olá, Beni Cookies! 🎄 Quero encomendar a *${nome}* de Natal.\n\nPode me confirmar a disponibilidade e a data?`,
    cookietoneRapido: "Olá, Beni Cookies! 🎄 Quero encomendar meu Cookietone. Pode me ajudar a escolher o sabor e a data?",
  },
};

export type Site = typeof site;
