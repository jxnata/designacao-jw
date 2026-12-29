// @ts-expect-error o projeto não inclui os tipos do Node
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarS89, montarFolhasS89 } from "./s89";

beforeEach(() => {
  const template = readFileSync("src/assets/S-89_T.pdf");
  vi.stubGlobal("fetch", async () => new Response(template));
});
afterEach(() => vi.unstubAllGlobals());

describe("montarFolhasS89", () => {
  it("coloca quatro S-89 por página A4", async () => {
    const dados = { nome: "Ana", ajudante: "Bia", data: "30/12/2026", numeroParte: "4", sala: "principal" as const };
    const formularios = await Promise.all(Array.from({ length: 5 }, () => gerarS89(dados)));
    const paginas = (await PDFDocument.load(await montarFolhasS89(formularios))).getPages();
    expect(paginas).toHaveLength(2);
    expect(paginas[0].getSize()).toEqual({ width: 595.28, height: 841.89 });
  });
});
