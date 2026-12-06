# Beni Cookies — landing page

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · GSAP + ScrollTrigger · Lenis.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## O que editar (sem mexer no código)

Tudo que é comercial fica em **`src/config/site.ts`**:

| Campo | Para quê |
| --- | --- |
| `contato.whatsapp` | Número com DDI+DDD, só dígitos (ex.: `5511999998888`). Vazio = o WhatsApp abre para o cliente escolher o contato. |
| `contato.*`, `redes` | Instagram, cidade, área de entrega, horários, antecedência. |
| `cardapio` | Sabores, descrições, `preco` (`null` = "Valor sob consulta"), `disponibilidade` (`null` = sem selo), imagem. |
| `combos` | Combos do catálogo: itens, preço e preço "de" (riscado), fotos em miniatura. |
| `natal` | Campanha do Cookietone: `modo`, datas, sabores (com foto e preço), formatos, boxes de cookies, aviso de antecedência. |
| `mensagens` | Textos pré-preenchidos enviados ao WhatsApp. |

Textos entre colchetes (`[A DEFINIR]`, `[Sabor 2 — a definir]` …) são **placeholders**: substitua antes de divulgar.

### Campanha de Natal (liga/desliga)

- `natal.modo = "auto"` → a seção aparece somente entre `natal.inicio` e `natal.fim` (fuso de Brasília).
  A página é revalidada a cada hora, então em janeiro ela sai do ar sozinha, sem novo build.
- `"ativo"` / `"inativo"` → força ligado/desligado.
- A variável de ambiente `CAMPANHA_NATAL=ativo|inativo|auto` tem prioridade sobre o arquivo
  (útil para desligar pelo painel da hospedagem).

Com a campanha desligada somem: a seção, o link "Cookietone" do menu/rodapé e o botão "Ver o Cookietone".

## Fotos

- `public/images/produtos/`: recortes das fotos do catálogo do WhatsApp (originais em
  `scripts/frames/source/catalogo/`).
- `public/images/natal/`: recortes do cardápio de Natal 2026
  (`scripts/frames/source/catalogo/cardapio-natal-2026.pdf`).

Para trocar uma foto, substitua o arquivo mantendo o nome ou altere o caminho em `src/config/site.ts`.

## Animações de abertura

### Cookie (CGI renderizado)

A abertura do cookie é uma sequência de 120 quadros **renderizados em 3D com path tracing**
(Mitsuba 3 + denoise Intel Open Image Denoise), exibida em `<canvas>` conforme o scroll
(`src/lib/frame-sequence.ts`). Há dois conjuntos com câmera própria: `desktop` (1440×990) e
`mobile` (760×1000, metades mais próximas e enquadramento vertical).

- **Modelo** (`scripts/cgi/cookie.py`): massa estilo New York gerada por SDF + marching cubes
  (cristas assadas, poucas fissuras de placa, borda mais tostada), texturas de crosta
  (albedo caramelizado, rugosidade e craquelado do açúcar) e do miolo, pedaços de chocolate
  amolecidos ou picados e a cavidade do recheio.
- **Ruptura**: as metades são a partição de um único volume por um campo 3D, então as duas faces
  são exatamente complementares e não há emenda com o cookie fechado. A crosta usa as normais do
  volume inteiro; a ruptura contorna os pedaços de chocolate.
- **Recheio** (`scripts/cgi/filling.py`): campo volumétrico no espaço do vão, levado ao mundo pelas
  transformações das duas metades. O recheio é uma massa contínua que se perfura e vira membranas;
  restam poucos fios viscosos de espessuras diferentes, que rompem um a um. As pontas recuam,
  pendem e ficam aderidas às faces. O Ninho é mais pastoso e rompe antes.
- **Timeline** (`scripts/cgi/timeline.py`): câmera, luz (suave → dramática), quebra em "V",
  abertura tipo livro (as faces giram para a câmera) e migalhas são funções determinísticas do
  progresso.
- **Render**: filtro de reconstrução *box*, necessário para o denoise funcionar. Com o filtro
  gaussiano o ruído fica correlacionado e o OIDN o preserva como se fosse textura.
- **Na página**: um único canvas persistente; a timeline GSAP (textos, fundo, palco) e o quadro
  exibido derivam do mesmo progresso amortecido (`Damped`), então tudo reverte junto ao subir.

Para renderizar de novo (≈3 h numa CPU de 8 núcleos):

```bash
pip install mitsuba scikit-image scipy pyoidn numpy pillow
cd scripts/cgi
python cookie.py                  # malhas e texturas do cookie (cache/)
python render_frames.py preview desktop 0.1 0.5 0.8   # quadros de teste em preview/
./run_all.sh                      # geometria + render + WebP (desktop e mobile)
```

Se mudar a quantidade de quadros, atualize `FRAMES` em `HeroExperience.tsx`.

Os quadros são servidos com cache de 1 ano (`next.config.ts`) e a URL leva `?v=` com a versão em
`src/lib/frames-version.ts`. A exportação (`render_frames.py export`) atualiza essa versão sozinha,
então um render novo nunca fica preso no cache dos visitantes.

### Cookietone

A revelação do Cookietone é um zoom controlado pelo scroll sobre a foto `natal.imagemAberto`
(`public/images/cookietone-aberto.webp`). Para trocar, basta substituir a imagem ou o caminho na config.

`scripts/frames/make_assets.py` gera o logo transparente, os ícones e a imagem de Open Graph.

## Acessibilidade e movimento

- As animações rodam sempre, inclusive com "reduzir movimento" ligado no sistema (`data-motion="full"` fixo em `layout.tsx`).
- Navegação por teclado, link "Pular para o conteúdo", rótulos ARIA nos canvas e formulário com `label`s.

## SEO

Metadados e Open Graph em `src/app/layout.tsx`, JSON-LD (`Bakery`) em `src/app/page.tsx`,
`robots.txt` e `sitemap.xml` gerados automaticamente. Ajuste `site.url` com o domínio real.
