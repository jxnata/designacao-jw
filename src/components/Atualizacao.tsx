import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { CheckCircle2, Download, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { criarContadorProgresso, limparNotas } from "../lib/atualizacao";

type Estado = "parado" | "verificando" | "em_dia" | "disponivel" | "baixando" | "instalada";

const LINK_RELEASES = "github.com/jxnata/designacao-jw/releases/latest";

/** Verifica e instala a versão mais recente publicada no GitHub. Só acessa
 * a internet quando a pessoa clica em um dos botões. */
export default function Atualizacao() {
  const [versao, setVersao] = useState("");
  const [estado, setEstado] = useState<Estado>("parado");
  const [update, setUpdate] = useState<Update | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    getVersion().then(setVersao);
  }, []);

  async function verificar() {
    setErro(null);
    setEstado("verificando");
    try {
      const encontrada = await check({ timeout: 30_000 });
      setUpdate(encontrada);
      setEstado(encontrada ? "disponivel" : "em_dia");
    } catch (e) {
      console.error(e);
      setErro(`Não foi possível verificar se há atualizações. Confira a internet e tente de novo. (${String(e)})`);
      setEstado("parado");
    }
  }

  async function atualizar() {
    if (!update) return;
    setErro(null);
    setProgresso(null);
    setEstado("baixando");
    try {
      const contar = criarContadorProgresso();
      // No Windows o instalador fecha e reabre o app sozinho, então o
      // código abaixo só chega a rodar no macOS e no Linux.
      await update.downloadAndInstall((evento) => setProgresso(contar(evento)));
    } catch (e) {
      console.error(e);
      setErro(`Não foi possível atualizar. Tente de novo ou baixe o instalador em ${LINK_RELEASES}. (${String(e)})`);
      setEstado("disponivel");
      return;
    }
    setEstado("instalada");
    try {
      await relaunch();
    } catch (e) {
      // A atualização já está instalada; basta a pessoa reabrir o app.
      console.error(e);
    }
  }

  const notas = limparNotas(update?.body);

  return (
    <section className="rounded border border-slate-200 bg-white p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <RefreshCw className="size-4 text-teal-700" />
        Atualização do app
      </h2>
      <p className="mb-3 mt-1 text-xs text-slate-500">
        {versao && `Versão instalada: ${versao}. `}A verificação usa a internet e só acontece quando você clica no
        botão.
      </p>

      {(estado === "parado" || estado === "verificando" || estado === "em_dia") && (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-50"
          onClick={verificar}
          disabled={estado === "verificando"}
        >
          {estado === "verificando" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          {estado === "verificando" ? "Verificando…" : "Verificar atualizações"}
        </button>
      )}

      {estado === "em_dia" && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-emerald-700">
          <CheckCircle2 className="size-4 shrink-0" />
          Você já está usando a versão mais recente.
        </p>
      )}

      {update && (estado === "disponivel" || estado === "baixando") && (
        <div>
          <p className="text-sm font-medium text-slate-800">Versão {update.version} disponível</p>
          {notas && (
            <div className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded bg-slate-50 p-2 text-xs text-slate-600">
              {notas}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            O app vai fechar e abrir de novo. Seus dados continuam no lugar.
          </p>
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-1.5 rounded bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
            onClick={atualizar}
            disabled={estado === "baixando"}
          >
            {estado === "baixando" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {estado === "disponivel"
              ? "Atualizar agora"
              : progresso === 100
                ? "Instalando…"
                : `Baixando…${progresso != null ? ` ${progresso}%` : ""}`}
          </button>
        </div>
      )}

      {estado === "instalada" && (
        <p className="text-sm text-emerald-700">
          Atualização instalada. Se o app não reabrir sozinho, feche e abra de novo.
        </p>
      )}

      {erro && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
    </section>
  );
}
