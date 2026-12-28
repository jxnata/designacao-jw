import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Config, ItemPreview, Parte, ParteParaDesignar, Semana } from "./types";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("./db", () => ({
  getConfig: async () => ({}),
  historicoParaBalanceador: async () => [],
  listarPessoas: async () => [],
}));

import { gerarPreview, trocarPessoa, unidadesDaSemana } from "./designacao";
import { ehParteDoPresidente } from "./regras";

const semana = { id: 1, ordinal: 1, evento: null } as Semana;
const base = { semana_id: 1, secao: "ministerio", titulo: "Fazendo discípulos", tem_ajudante: false };
const partes = [
  {
    ...base,
    id: 10,
    tipo: "ministerio_discurso",
    descricao: "Discurso a ser feito pelo presidente. Faça um resumo da lmd 11:3.",
  },
  { ...base, id: 11, tipo: "ministerio_discurso", descricao: "Discurso. lmd A:23" },
] as Parte[];
const config = { congregacao_sinais: true, sala_b: true, sala_c: false } as Config;

const PRESIDENTES: Record<string, number> = { "1:presidente": 100, "1:presidente@b": 200 };
const pessoaDe = (itens: ItemPreview[], id: string) => itens.find((i) => i.parte_id === id)?.pessoa_id;

describe("ehParteDoPresidente", () => {
  it("reconhece só as partes reservadas ao presidente", () => {
    expect(partes.map(ehParteDoPresidente)).toEqual([true, false]);
    expect(ehParteDoPresidente({ descricao: "Discurso a ser feito pelo superintendente de serviço." })).toBe(false);
  });
});

describe("partes do presidente no preview", () => {
  let itens: ItemPreview[];

  beforeEach(async () => {
    invoke.mockImplementation(async (_: string, { partes }: { partes: ParteParaDesignar[] }) =>
      partes.map((p) => ({ parte_id: p.parte_id, pessoa_id: PRESIDENTES[p.parte_id] ?? 5, ajudante_id: null })),
    );
    itens = await gerarPreview([semana], unidadesDaSemana(semana, partes, config));
  });

  it("ficam com o presidente de cada sala, fora do sorteio", () => {
    expect(pessoaDe(itens, "1:oracao_inicial")).toBe(100);
    expect(pessoaDe(itens, "1:parte:10")).toBe(100);
    expect(pessoaDe(itens, "1:parte:10@b")).toBe(200);
    expect(pessoaDe(itens, "1:parte:11")).toBe(5);
    const sorteadas = invoke.mock.lastCall![1].partes.map((p: ParteParaDesignar) => p.parte_id);
    expect(sorteadas).not.toContain("1:parte:10");
    expect(sorteadas).not.toContain("1:parte:10@b");
  });

  it("acompanham a troca do presidente da mesma sala", () => {
    const novo = trocarPessoa(itens, "1:presidente", "pessoa_id", 300);
    expect(pessoaDe(novo, "1:parte:10")).toBe(300);
    expect(pessoaDe(novo, "1:parte:10@b")).toBe(200);
    expect(pessoaDe(novo, "1:parte:11")).toBe(5);
  });

  it("preservam um ajuste feito à mão", () => {
    const ajustado = trocarPessoa(itens, "1:parte:10", "pessoa_id", 7);
    expect(pessoaDe(trocarPessoa(ajustado, "1:presidente", "pessoa_id", 300), "1:parte:10")).toBe(7);
  });
});
