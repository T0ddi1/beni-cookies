/**
 * Player de sequência de frames (renderização CGI) em <canvas>, controlado por progresso 0..1.
 *
 * - Carregamento progressivo: 1º quadro, depois quadros-chave (a cada 16, 8, 4, 2, 1); quando o
 *   visitante rola antes do fim do download, os quadros próximos da posição atual passam na frente.
 * - Interpolação entre quadros vizinhos com soma pré-multiplicada (sem halo de alfa nas bordas).
 * - Canvas no tamanho nativo dos quadros: desenhar sem reamostrar custa ~3 ms por quadro
 *   interpolado (contra ~7 ms reamostrando); a escala para a tela fica com o compositor (GPU).
 * - Economia de dados / pouca memória: carrega metade dos quadros (a interpolação cobre o resto).
 */
export type FrameSequenceOptions = {
  /** Pasta pública, ex.: "/frames/cookie" (contém /desktop e /mobile). */
  basePath: string;
  count: number;
  ext?: string;
  mobileBreakpoint?: number;
  concurrency?: number;
  /** Versão dos arquivos (?v=), para cache longo sem ficar preso a quadros antigos. */
  version?: string;
};

type Frame = HTMLImageElement | null;

type NavigatorExtras = Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };

export class FrameSequence {
  private frames: Frame[];
  private ctx: CanvasRenderingContext2D | null;
  private progress = 0;
  private drawn = -1;
  private started = false;
  private destroyed = false;
  private ro: ResizeObserver | null = null;
  private queue: number[] = [];
  private loading = new Set<number>();
  private nativeW = 0;
  private nativeH = 0;
  private stride = 1;
  readonly set: "desktop" | "mobile";

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: FrameSequenceOptions,
  ) {
    this.frames = new Array(opts.count).fill(null);
    this.ctx = canvas.getContext("2d", { alpha: true });
    this.set = window.innerWidth < (opts.mobileBreakpoint ?? 768) ? "mobile" : "desktop";
    const nav = navigator as NavigatorExtras;
    if (nav.connection?.saveData || /(^|-)2g$/.test(nav.connection?.effectiveType ?? "") || (nav.deviceMemory ?? 8) <= 2) this.stride = 2;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
  }

  private url(i: number) {
    const v = this.opts.version ? `?v=${this.opts.version}` : "";
    return `${this.opts.basePath}/${this.set}/${String(i + 1).padStart(3, "0")}.${this.opts.ext ?? "webp"}${v}`;
  }

  private buildQueue() {
    const { count } = this.opts;
    const seen = new Set<number>();
    const out: number[] = [];
    const push = (i: number) => {
      if (i >= 0 && i < count && !seen.has(i) && (i % this.stride === 0 || i === count - 1)) {
        seen.add(i);
        out.push(i);
      }
    };
    push(0);
    for (const step of [32, 16, 8, 4, 2, 1]) for (let i = 0; i < count; i += step) push(i);
    push(count - 1);
    this.queue = out;
  }

  /** Próximo quadro a baixar: perto da posição atual, se faltar; senão, a fila padrão. */
  private next(): number | undefined {
    const cur = Math.round(this.progress * (this.opts.count - 1));
    for (let d = 0; d <= 10; d++) {
      for (const i of [cur + d, cur - d]) {
        const k = this.queue.indexOf(i);
        if (k >= 0) return this.queue.splice(k, 1)[0];
      }
    }
    return this.queue.shift();
  }

  /** Inicia o download (idempotente). Resolve quando o primeiro quadro estiver pronto. */
  load(): Promise<void> {
    if (this.started) return Promise.resolve();
    this.started = true;
    this.buildQueue();
    let first: () => void = () => {};
    const firstReady = new Promise<void>((r) => (first = r));
    const worker = async () => {
      for (let i = this.next(); i !== undefined && !this.destroyed; i = this.next()) {
        const img = new Image();
        img.decoding = "async";
        img.src = this.url(i);
        this.loading.add(i);
        try {
          await img.decode();
          if (this.destroyed) return;
          this.frames[i] = img;
          if (!this.nativeW) {
            this.nativeW = img.naturalWidth;
            this.nativeH = img.naturalHeight;
            this.resize();
          }
          if (i === 0) first();
          // redesenha se o quadro novo melhora a imagem atual
          const pos = this.progress * (this.opts.count - 1);
          if (Math.abs(i - pos) < 3) this.draw(true);
        } catch {
          if (i === 0) first();
        } finally {
          this.loading.delete(i);
        }
      }
    };
    const n = this.opts.concurrency ?? 5;
    for (let k = 0; k < n; k++) void worker();
    return firstReady;
  }

  private resize() {
    let w: number;
    let h: number;
    if (this.nativeW) {
      w = this.nativeW;
      h = this.nativeH;
    } else {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
      h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    }
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.draw(true);
    }
  }

  /** Desenha imediatamente (chamar dentro do requestAnimationFrame). */
  render(progress: number) {
    this.progress = Math.min(1, Math.max(0, progress));
    this.draw(false);
  }

  private loadedAround(pos: number): [number, number] {
    const n = this.opts.count;
    let a = Math.floor(pos);
    let b = Math.ceil(pos);
    while (a >= 0 && !this.frames[a]) a--;
    while (b < n && !this.frames[b]) b++;
    return [a, b < n ? b : -1];
  }

  private draw(force: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const pos = this.progress * (this.opts.count - 1);
    if (!force && Math.abs(pos - this.drawn) < 0.004) return;
    let [a, b] = this.loadedAround(pos);
    if (a < 0 && b < 0) return;
    if (a < 0) a = b;
    if (b < 0) b = a;
    const { width, height } = this.canvas;
    const t = b === a ? 0 : (pos - a) / (b - a);
    ctx.globalCompositeOperation = "copy";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (t < 0.002 || b === a) {
      ctx.globalAlpha = 1;
      ctx.drawImage(this.frames[a]!, 0, 0, width, height);
    } else if (t > 0.998) {
      ctx.globalAlpha = 1;
      ctx.drawImage(this.frames[b]!, 0, 0, width, height);
    } else {
      // (1-t)·A + t·B em cores pré-multiplicadas: interpolação correta também no alfa
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(this.frames[a]!, 0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = t;
      ctx.drawImage(this.frames[b]!, 0, 0, width, height);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    this.drawn = pos;
  }

  destroy() {
    this.destroyed = true;
    this.ro?.disconnect();
  }
}

/**
 * Amortecimento exponencial dependente do tempo: o valor exibido persegue o alvo (scroll) sem
 * saltos e sem atraso perceptível; o loop dorme quando converge.
 */
export class Damped {
  private cur = 0;
  private target = 0;
  private raf = 0;
  private last = 0;

  constructor(
    private apply: (v: number) => void,
    private lambda = 14,
  ) {}

  set(target: number, immediate = false) {
    this.target = target;
    if (immediate) {
      this.cur = target;
      this.apply(target);
      return;
    }
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.step);
    }
  }

  setLambda(l: number) {
    this.lambda = l;
  }

  private step = (now: number) => {
    const dt = Math.min(0.064, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const k = 1 - Math.exp(-dt * this.lambda);
    this.cur += (this.target - this.cur) * k;
    if (Math.abs(this.target - this.cur) < 0.00015) this.cur = this.target;
    this.apply(this.cur);
    this.raf = this.cur === this.target ? 0 : requestAnimationFrame(this.step);
  };

  get value() {
    return this.cur;
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
