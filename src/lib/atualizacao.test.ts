import { describe, expect, it } from "vitest";
import { criarContadorProgresso, limparNotas } from "./atualizacao";

describe("criarContadorProgresso", () => {
  it("acumula os blocos baixados", () => {
    const contar = criarContadorProgresso();
    expect(contar({ event: "Started", data: { contentLength: 200 } })).toBe(0);
    expect(contar({ event: "Progress", data: { chunkLength: 50 } })).toBe(25);
    expect(contar({ event: "Progress", data: { chunkLength: 100 } })).toBe(75);
    expect(contar({ event: "Finished" })).toBe(100);
  });

  it("devolve null quando o tamanho é desconhecido", () => {
    const contar = criarContadorProgresso();
    expect(contar({ event: "Started", data: {} })).toBeNull();
    expect(contar({ event: "Progress", data: { chunkLength: 50 } })).toBeNull();
  });
});

describe("limparNotas", () => {
  it("remove a marcação do CHANGELOG", () => {
    expect(limparNotas("### Corrigido\n\n- **Importação** do `.jwpub` ([lib](https://x.y))\n")).toBe(
      "Corrigido\n\n- Importação do .jwpub (lib)",
    );
    expect(limparNotas(undefined)).toBe("");
  });
});
