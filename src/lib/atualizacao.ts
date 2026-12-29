import type { DownloadEvent } from "@tauri-apps/plugin-updater";

/** Acumula os eventos de download do updater e devolve o progresso de 0 a
 * 100, ou `null` enquanto o servidor não informa o tamanho do arquivo. */
export function criarContadorProgresso(): (evento: DownloadEvent) => number | null {
  let total = 0;
  let baixado = 0;
  return (evento) => {
    if (evento.event === "Started") total = evento.data.contentLength ?? 0;
    if (evento.event === "Progress") baixado += evento.data.chunkLength;
    if (evento.event === "Finished") return 100;
    return total > 0 ? Math.min(100, Math.round((baixado / total) * 100)) : null;
  };
}

/** As notas vêm do CHANGELOG (markdown) e são exibidas como texto puro. */
export function limparNotas(notas: string | undefined): string {
  return (notas ?? "")
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*|`/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}
