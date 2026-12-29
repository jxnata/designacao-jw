import { CalendarClock, DoorOpen, Printer, Save, Users, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import Atualizacao from "../components/Atualizacao";
import { getConfig, salvarConfig } from "../lib/db";
import type { Config } from "../lib/types";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const CLASSE_CAMPO = "mt-1 h-9 w-full rounded border border-slate-300 px-2 text-sm";

function Cartao({ titulo, icone: Icone, children }: { titulo: string; icone: LucideIcon; children: ReactNode }) {
  return (
    <section className="rounded border border-slate-200 bg-white p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Icone className="size-4 text-teal-700" />
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Opcao({
  titulo,
  descricao,
  marcada,
  desabilitada = false,
  onChange,
}: {
  titulo: string;
  descricao?: string;
  marcada: boolean;
  desabilitada?: boolean;
  onChange: (marcada: boolean) => void;
}) {
  return (
    <label className={`flex items-start gap-2.5 py-2 ${desabilitada ? "opacity-50" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 accent-teal-700"
        checked={marcada}
        disabled={desabilitada}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="block text-sm text-slate-800">{titulo}</span>
        {descricao && <span className="block text-xs text-slate-500">{descricao}</span>}
      </span>
    </label>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="border-t border-slate-100 py-2 first-of-type:border-t-0 first-of-type:pt-0 last:pb-0">
      <h3 className="text-xs font-medium text-slate-500">{titulo}</h3>
      {children}
    </div>
  );
}

export default function Configuracoes() {
  const [config, setConfig] = useState<Config | null>(null);
  const [alterado, setAlterado] = useState(false);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    getConfig().then(setConfig);
  }, []);

  if (!config) return <p className="text-sm text-slate-500">Carregando…</p>;

  function alterar(mudancas: Partial<Config>) {
    setConfig((c) => (c ? { ...c, ...mudancas } : c));
    setAlterado(true);
    setSalvo(false);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    await salvarConfig(config);
    setAlterado(false);
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2000);
  }

  return (
    <form onSubmit={salvar}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">Configurações</h1>
        <div className="flex items-center gap-3">
          {alterado && <span className="text-sm text-amber-700">Alterações não salvas</span>}
          {salvo && <span className="text-sm text-emerald-600">Salvo!</span>}
          <button className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800">
            <Save className="size-4" />
            Salvar
          </button>
        </div>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <Cartao titulo="Congregação e reunião" icone={CalendarClock}>
            <label className="mb-3 block text-xs font-medium text-slate-600">
              Nome da congregação
              <input
                className={CLASSE_CAMPO}
                value={config.congregacao}
                onChange={(e) => alterar({ congregacao: e.target.value })}
              />
            </label>
            <div className="mb-2 grid grid-cols-3 items-end gap-3">
              <label className="block text-xs font-medium text-slate-600">
                Dia da reunião
                <select
                  className={CLASSE_CAMPO}
                  value={config.dia_semana}
                  onChange={(e) => alterar({ dia_semana: Number(e.target.value) })}
                >
                  {DIAS.map((d, i) => (
                    <option key={i} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Início
                <input
                  type="time"
                  className={CLASSE_CAMPO}
                  value={config.horario}
                  onChange={(e) => alterar({ horario: e.target.value })}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Transição (min)
                <input
                  type="number"
                  min={0}
                  max={5}
                  className={CLASSE_CAMPO}
                  title="Tempo entre as partes de estudante"
                  value={config.transicao_min}
                  onChange={(e) => alterar({ transicao_min: Number(e.target.value) })}
                />
              </label>
            </div>
            <Opcao
              titulo="Congregação de Língua de Sinais"
              descricao="O Estudo Bíblico de Congregação não tem leitor."
              marcada={config.congregacao_sinais}
              onChange={(v) =>
                alterar({
                  congregacao_sinais: v,
                  usar_anciaos_leitura_ebc: v ? false : config.usar_anciaos_leitura_ebc,
                })
              }
            />
          </Cartao>

          <Cartao titulo="Salas adicionais" icone={DoorOpen}>
            <Opcao
              titulo="Usar Sala B"
              descricao="Leitura e ministério ganham designações próprias na sala."
              marcada={config.sala_b}
              onChange={(v) => alterar({ sala_b: v, sala_c: v ? config.sala_c : false })}
            />
            <Opcao
              titulo="Usar Sala C"
              descricao="Disponível quando a Sala B está em uso."
              marcada={config.sala_b && config.sala_c}
              desabilitada={!config.sala_b}
              onChange={(v) => alterar({ sala_c: v })}
            />
          </Cartao>

          <Cartao titulo="Impressão" icone={Printer}>
            <Opcao
              titulo="Exibir o dia exato da reunião"
              descricao="Mostra a data no cabeçalho de cada semana, ex.: quarta, 30 de dezembro."
              marcada={config.exibir_dia_reuniao}
              onChange={(v) => alterar({ exibir_dia_reuniao: v })}
            />
          </Cartao>
        </div>

        <div className="space-y-4">
          <Cartao titulo="Quem pode ser designado" icone={Users}>
            <Grupo titulo="Presidência">
              <Opcao
                titulo="Usar servos ministeriais na presidência"
                marcada={config.usar_servos_presidencia}
                onChange={(v) => alterar({ usar_servos_presidencia: v })}
              />
            </Grupo>
            <Grupo titulo="Leitura da Bíblia">
              <Opcao
                titulo="Usar anciãos na Leitura da Bíblia"
                marcada={config.usar_anciaos_leitura}
                onChange={(v) => alterar({ usar_anciaos_leitura: v })}
              />
            </Grupo>
            <Grupo titulo="Faça Seu Melhor no Ministério">
              <Opcao
                titulo="Usar homens nas demonstrações"
                descricao="As duplas sorteadas são sempre homem com homem e mulher com mulher."
                marcada={config.usar_homens_demonstracoes}
                onChange={(v) => alterar({ usar_homens_demonstracoes: v })}
              />
            </Grupo>
            <Grupo titulo="Estudo Bíblico de Congregação">
              <Opcao
                titulo="Usar servos ministeriais como dirigentes"
                marcada={config.usar_servos_estudo_biblico}
                onChange={(v) => alterar({ usar_servos_estudo_biblico: v })}
              />
              <Opcao
                titulo="Usar anciãos como leitores"
                descricao={
                  config.congregacao_sinais ? "Não se aplica a congregações de Língua de Sinais." : undefined
                }
                marcada={!config.congregacao_sinais && config.usar_anciaos_leitura_ebc}
                desabilitada={config.congregacao_sinais}
                onChange={(v) => alterar({ usar_anciaos_leitura_ebc: v })}
              />
            </Grupo>
          </Cartao>

          <Atualizacao />
        </div>
      </div>
    </form>
  );
}
