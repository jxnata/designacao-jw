import { describe, expect, it } from "vitest";
import { dataDaReuniao, formatarDiaReuniao } from "./datas";

describe("formatarDiaReuniao", () => {
  it("mostra dia da semana, dia e mês, inclusive na virada do ano", () => {
    expect(formatarDiaReuniao(dataDaReuniao(2026, 53, 3))).toBe("quarta, 30 de dezembro");
    expect(formatarDiaReuniao(dataDaReuniao(2026, 53, 6))).toBe("sábado, 2 de janeiro");
  });
});
