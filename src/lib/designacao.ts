import { invoke } from "@tauri-apps/api/core";
import {
  getConfig,
  historicoParaBalanceador,
  listarDesignacoesPorSemana,
  listarPartes,
  listarPessoas,
} from "./db";
import type {
  Config,
  DesignacaoHistorica,
  DesignacaoResultado,
  EventoSemana,
  ItemPreview,
  Parte,
  ParteParaDesignar,
  Pessoa,
  PessoaAssign,
  Sala,
  Semana,
} from "./types";
import { EVENTOS_SEM_REUNIAO, ROTULO_TIPO, TITULO_DISCURSO_VISITA } from "./types";
import { ehParteDoPresidente } from "./regras";
import { SECAO_POR_TIPO } from "./secoes";

/** Salas adicionais, na ordem em que devem aparecer (depois do salão
 * principal). Sala C só faz sentido quando a Sala B também está ativa — essa
 * regra já é reforçada na tela de Configurações. */
const SALAS_ADICIONAIS: Sala[] = ["b", "c"];

/** Monta a chave sintética de uma unidade de designação. Salas adicionais
 * ganham um sufixo `@sala` — o salão principal não leva sufixo, para não
 * quebrar dados/edições já gravados antes da feature de salas existir. */
export function chaveUnidade(semanaId: number, sufixo: string, sala: Sala): string {
  const base = `${semanaId}:${sufixo}`;
  return sala === "principal" ? base : `${base}@${sala}`;
}

/** Desfaz `chaveUnidade`, devolvendo a semana, o `parte_id` numérico (ou
 * `null` para presidente/orações) e a sala. */
export function parsearChave(chave: string): { semana_id: number; parte_id: number | null; sala: Sala } {
  const [semSala, sufixoSala] = chave.split("@") as [string, Sala | undefined];
  const sala: Sala = sufixoSala ?? "principal";
  const [semanaIdTexto, , parteIdTexto] = semSala.split(":");
  const parte_id = semSala.includes(":parte:") ? Number(parteIdTexto) : null;
  return { semana_id: Number(semanaIdTexto), parte_id, sala };
}

function paraAssign(p: Pessoa): PessoaAssign {
  return { ...p, sexo: p.sexo };
}

/** Monta, para uma semana, a lista completa de "unidades de designação" na
 * ordem em que aparecem no programa: presidente, oração inicial, as partes
 * extraídas do wol (tesouros/ministério/vida cristã/estudo) e oração
 * final. Presidente e orações não vêm da apostila — são papéis que a
 * própria congregação preenche toda semana.
 *
 * Quando a congregação usa salas adicionais (`sala_b`/`sala_c`), cada sala
 * ativa ganha seu próprio presidente e sua própria réplica das partes de
 * Leitura da Bíblia e Faça Seu Melhor no Ministério — as únicas que fazem
 * sentido fora do salão principal. */
export function unidadesDaSemana(
  semana: Semana,
  partes: Parte[],
  config: Pick<Config, "congregacao_sinais" | "sala_b" | "sala_c">,
): ItemPreview[] {
  const unidades: ItemPreview[] = [];
  unidades.push({
    parte_id: chaveUnidade(semana.id, "presidente", "principal"),
    semana_id: semana.id,
    tipo: "presidente",
    titulo: ROTULO_TIPO.presidente,
    duracao_min: 0,
    tem_ajudante: false,
    pessoa_id: null,
    ajudante_id: null,
    sala: "principal",
  });
  unidades.push({
    parte_id: chaveUnidade(semana.id, "oracao_inicial", "principal"),
    semana_id: semana.id,
    tipo: "oracao_inicial",
    titulo: ROTULO_TIPO.oracao_inicial,
    duracao_min: 0,
    tem_ajudante: false,
    pessoa_id: null,
    ajudante_id: null,
    sala: "principal",
  });
  for (const p of partes) {
    unidades.push({
      parte_id: chaveUnidade(semana.id, `parte:${p.id}`, "principal"),
      semana_id: semana.id,
      tipo: p.tipo,
      titulo: p.titulo,
      duracao_min: p.duracao_min,
      // Estudo Bíblico de Congregação ganha o slot de leitor nas
      // congregações comuns (alguém lê o parágrafo em voz alta enquanto o
      // dirigente conduz) — em congregação de língua de sinais isso não
      // existe, pois a condução já é toda em sinais.
      tem_ajudante: p.tipo === "estudo_biblico" ? !config.congregacao_sinais : p.tem_ajudante,
      pessoa_id: null,
      ajudante_id: null,
      sala: "principal",
      do_presidente: ehParteDoPresidente(p),
    });
  }
  unidades.push({
    parte_id: chaveUnidade(semana.id, "oracao_final", "principal"),
    semana_id: semana.id,
    tipo: "oracao_final",
    titulo: ROTULO_TIPO.oracao_final,
    duracao_min: 0,
    tem_ajudante: false,
    pessoa_id: null,
    ajudante_id: null,
    sala: "principal",
  });

  const partesMinisterio = partes.filter((p) => SECAO_POR_TIPO[p.tipo] === "ministerio");
  const salasAtivas = SALAS_ADICIONAIS.filter(
    (sala) => (sala === "b" && config.sala_b) || (sala === "c" && config.sala_b && config.sala_c),
  );
  for (const sala of salasAtivas) {
    unidades.push({
      parte_id: chaveUnidade(semana.id, "presidente", sala),
      semana_id: semana.id,
      tipo: "presidente",
      titulo: ROTULO_TIPO.presidente,
      duracao_min: 0,
      tem_ajudante: false,
      pessoa_id: null,
      ajudante_id: null,
      sala,
    });
    for (const p of partesMinisterio) {
      unidades.push({
        parte_id: chaveUnidade(semana.id, `parte:${p.id}`, sala),
        semana_id: semana.id,
        tipo: p.tipo,
        titulo: p.titulo,
        duracao_min: p.duracao_min,
        tem_ajudante: p.tem_ajudante,
        pessoa_id: null,
        ajudante_id: null,
        sala,
        do_presidente: ehParteDoPresidente(p),
      });
    }
  }

  return unidades;
}

/** Aplica o efeito de um evento sobre as unidades de uma semana:
 * assembleia/congresso/celebração cancelam a reunião inteira (todas as
 * unidades ficam bloqueadas e sem ninguém designado); visita substitui só
 * o Estudo Bíblico de Congregação pelo discurso da visita, sem leitor. */
export function aplicarEvento(unidades: ItemPreview[], evento: EventoSemana | null): ItemPreview[] {
  if (!evento) return unidades.map((u) => ({ ...u, bloqueado: false }));

  if (EVENTOS_SEM_REUNIAO.includes(evento)) {
    return unidades.map((u) => ({ ...u, pessoa_id: null, ajudante_id: null, bloqueado: true }));
  }

  // evento === "visita"
  return unidades.map((u) =>
    u.tipo === "estudo_biblico"
      ? {
          ...u,
          titulo: TITULO_DISCURSO_VISITA,
          tem_ajudante: false,
          pessoa_id: null,
          ajudante_id: null,
          bloqueado: true,
        }
      : { ...u, bloqueado: false },
  );
}

/** Busca as partes de cada semana no banco e monta a lista de unidades de
 * todas elas, já na ordem cronológica (por `ordinal`). */
export async function montarUnidades(semanas: Semana[]): Promise<ItemPreview[]> {
  const ordenadas = [...semanas].sort((a, b) => a.ordinal - b.ordinal);
  const config = await getConfig();
  const todas: ItemPreview[] = [];
  for (const s of ordenadas) {
    const partes = await listarPartes(s.id);
    todas.push(...unidadesDaSemana(s, partes, config));
  }
  return todas;
}

/** Reagrupa `unidades` por semana e aplica `aplicarEvento` a cada grupo
 * conforme o evento marcado naquela semana (`null` quando não há). */
function aplicarEventosPorSemana(
  unidades: ItemPreview[],
  eventoPorSemanaId: Map<number, EventoSemana | null>,
): ItemPreview[] {
  const porSemana = new Map<number, ItemPreview[]>();
  for (const u of unidades) {
    if (!porSemana.has(u.semana_id)) porSemana.set(u.semana_id, []);
    porSemana.get(u.semana_id)!.push(u);
  }
  const resultado: ItemPreview[] = [];
  for (const [semanaId, itens] of porSemana) {
    resultado.push(...aplicarEvento(itens, eventoPorSemanaId.get(semanaId) ?? null));
  }
  return resultado;
}

/** Carrega o preview editável de semanas já designadas (`status = 'final'`),
 * preenchendo cada unidade com o que já está gravado — sem rodar o
 * balanceador. Usado pela edição de designações existentes. */
export async function carregarPreviewExistente(semanas: Semana[]): Promise<ItemPreview[]> {
  const unidades = await montarUnidades(semanas);
  const porChave = new Map<string, { pessoa_id: number | null; ajudante_id: number | null }>();
  for (const s of semanas) {
    const designacoes = await listarDesignacoesPorSemana(s.id);
    for (const d of designacoes) {
      const sufixo = d.parte_id ? `parte:${d.parte_id}` : d.tipo;
      const chave = chaveUnidade(s.id, sufixo, d.sala);
      porChave.set(chave, { pessoa_id: d.pessoa_id, ajudante_id: d.ajudante_id });
    }
  }
  const preenchido = unidades.map((u) => {
    const d = porChave.get(u.parte_id);
    return d ? { ...u, pessoa_id: d.pessoa_id, ajudante_id: d.ajudante_id } : u;
  });
  const eventoPorSemanaId = new Map(semanas.map((s) => [s.id, s.evento]));
  return aplicarEventosPorSemana(preenchido, eventoPorSemanaId);
}

/** Roda o balanceador em Rust sobre as unidades informadas e devolve o
 * preview já preenchido com as sugestões (editável na tela seguinte). */
export async function gerarPreview(
  semanas: Semana[],
  unidades: ItemPreview[],
): Promise<ItemPreview[]> {
  const pessoas = await listarPessoas(false);
  const historicoBruto = await historicoParaBalanceador();
  const config = await getConfig();
  const semanaOrdinalPorId = new Map(semanas.map((s) => [s.id, s.ordinal]));

  // Unidades atingidas por um evento (assembleia/congresso/visita/
  // celebração) já saem zeradas e marcadas como bloqueadas aqui — nem
  // entram no sorteio do balanceador, para não "gastar" ninguém em partes
  // que não vão existir.
  const eventoPorSemanaId = new Map(semanas.map((s) => [s.id, s.evento]));
  const unidadesComEvento = aplicarEventosPorSemana(unidades, eventoPorSemanaId);

  const historico: DesignacaoHistorica[] = historicoBruto.map((h) => ({
    pessoa_id: h.pessoa_id,
    tipo: h.tipo as ItemPreview["tipo"],
    semana_ordinal: h.semana_ordinal,
    como_ajudante: h.como_ajudante,
  }));

  // A oração inicial não passa pelo balanceador: é sempre feita por quem
  // preside a reunião naquela semana, então nem entra no sorteio. O mesmo
  // vale para as partes que a apostila reserva ao presidente.
  const partesParaDesignar: ParteParaDesignar[] = unidadesComEvento
    .filter((u) => u.tipo !== "oracao_inicial" && !u.do_presidente && !u.bloqueado)
    .map((u) => ({
      parte_id: u.parte_id,
      semana_ordinal: semanaOrdinalPorId.get(u.semana_id) ?? 0,
      tipo: u.tipo,
      tem_ajudante: u.tem_ajudante,
    }));

  const resultado = await invoke<DesignacaoResultado[]>("gerar_atribuicoes", {
    pessoas: pessoas.map(paraAssign),
    historico,
    partes: partesParaDesignar,
    config: {
      usar_servos_presidencia: config.usar_servos_presidencia,
      usar_servos_estudo_biblico: config.usar_servos_estudo_biblico,
      usar_anciaos_leitura: config.usar_anciaos_leitura,
      usar_anciaos_leitura_ebc: config.usar_anciaos_leitura_ebc,
      usar_homens_demonstracoes: config.usar_homens_demonstracoes,
    },
  });

  const porId = new Map(resultado.map((r) => [r.parte_id, r]));
  const presidentes = new Map<string, number | null>();
  for (const u of unidadesComEvento) {
    if (u.tipo === "presidente") {
      presidentes.set(`${u.semana_id}:${u.sala}`, porId.get(u.parte_id)?.pessoa_id ?? null);
    }
  }

  return unidadesComEvento.map((u) => {
    if (u.bloqueado) return u;
    // A oração inicial só existe no salão principal, então acompanha o
    // presidente de lá; as partes do presidente seguem o de cada sala.
    if (u.tipo === "oracao_inicial" || u.do_presidente) {
      return { ...u, pessoa_id: presidentes.get(`${u.semana_id}:${u.sala}`) ?? null, ajudante_id: null };
    }
    const r = porId.get(u.parte_id);
    return { ...u, pessoa_id: r?.pessoa_id ?? null, ajudante_id: r?.ajudante_id ?? null };
  });
}

/** Troca a pessoa (ou o ajudante) de uma unidade do preview. Ao trocar o
 * presidente, as partes reservadas a ele na mesma semana e sala vão junto —
 * exceto as que já tinham sido ajustadas à mão para outra pessoa. */
export function trocarPessoa(
  itens: ItemPreview[],
  parteId: string,
  campo: "pessoa_id" | "ajudante_id",
  valor: number | null,
): ItemPreview[] {
  const alvo = itens.find((i) => i.parte_id === parteId);
  if (!alvo) return itens;
  const trocaPresidente = alvo.tipo === "presidente" && campo === "pessoa_id";
  return itens.map((i) => {
    if (i.parte_id === parteId) return { ...i, [campo]: valor };
    const acompanha =
      trocaPresidente &&
      i.do_presidente &&
      !i.bloqueado &&
      i.semana_id === alvo.semana_id &&
      i.sala === alvo.sala &&
      (i.pessoa_id === null || i.pessoa_id === alvo.pessoa_id);
    return acompanha ? { ...i, pessoa_id: valor } : i;
  });
}
