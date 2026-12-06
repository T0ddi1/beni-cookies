import { site } from "@/config/site";

type Modo = "ativo" | "inativo" | "auto";

/**
 * Decide se a campanha de Natal está no ar.
 * Prioridade: variável de ambiente CAMPANHA_NATAL > site.natal.modo.
 * No modo "auto", compara a data atual (fuso de Brasília) com o período configurado.
 */
export function campanhaNatalAtiva(agora: Date): boolean {
  const env = process.env.CAMPANHA_NATAL?.toLowerCase() as Modo | undefined;
  const modo: Modo = env === "ativo" || env === "inativo" || env === "auto" ? env : site.natal.modo;
  if (modo === "ativo") return true;
  if (modo === "inativo") return false;
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora); // AAAA-MM-DD
  return hoje >= site.natal.inicio && hoje <= site.natal.fim;
}
