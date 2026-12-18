import React, { useEffect, useState } from 'react';
import { ClipboardList, Pencil } from 'lucide-react';
import { formatCurrency } from '../../types/pricing';
import { OptionChip } from './CalcControls';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

/*
 * PERGUNTAS DO ORÇAMENTO — aba Adesivos (18/12/26, a pedido do Étto).
 *
 * "é laminado? vai ter instalação externa? porque isso muda totalmente o preço
 * da tabela, e reduz erros de quem está orçando".
 *
 * As duas respostas mudam o preço em ordens de grandeza diferentes do que o
 * vendedor enxerga na tela: a laminação troca o R$/m² (100 → 150, +50%) e a
 * instalação soma um valor fechado que NÃO está em lugar nenhum da tabela por
 * m². Antes disto, esquecer qualquer uma das duas saía como orçamento válido,
 * sem aviso nenhum — e o erro só aparecia na hora de executar.
 *
 * Por que DIÁLOGO e não mais duas caixas na coluna da esquerda: caixa é fácil
 * de não ver. A tela já tem medida, tipo, máscara, dificuldade, nota fiscal e
 * deslocamento; mais dois controles no meio disso não reduzem erro nenhum.
 * O diálogo obriga a responder uma vez, e o preço fica retido até lá — mesmo
 * critério de "zero não vira preço" que o resto do app usa, só que aqui o que
 * falta é uma resposta, não um número.
 *
 * ⚠️ É a PRIMEIRA janela modal de uma calculadora neste app (o `Dialog` já
 * existia, usado só em Configurações). Por isso as três proteções abaixo:
 *   1. **Abre depois que o vendedor PARA de digitar** (`ESPERA_MS`), não a cada
 *      tecla. Sem isso, digitar "0,3" na altura abriria a janela entre o "0," e
 *      o "3" — a medida fica válida no meio da digitação.
 *   2. **Abre UMA vez por orçamento.** Trocar o tipo ou corrigir a medida não
 *      reabre: as duas respostas ficam à vista na coluna da esquerda, e há
 *      botão para rever. Reabrir a cada clique transformaria a proteção em
 *      obstáculo, e vendedor com pressa aprende a fechar sem ler.
 *   3. **Limpar a medida zera as respostas** — é o gesto de "começar outro
 *      orçamento", e aí as perguntas valem de novo.
 *
 * Fechar sem responder (Esc, clique fora) NÃO responde por ele: o preço
 * continua retido com um aviso e um botão. Assumir "não" no silêncio seria
 * exatamente o erro que isto existe para evitar.
 *
 * ⚠️ **Nem toda tela faz as duas perguntas.** `perguntaLaminacao` liga a
 * primeira, e ela fica DESLIGADA no Recorte 1 e 2 Cores (18/12/26, o Étto:
 * "adesivo recorte não tem laminação... se vai máscara transparente"). No
 * recorte, o que a laminação seria é a **máscara de transferência**, que já tem
 * caixa própria e vai como `p_com_mascara` para o motor, e o tempo de limpeza
 * já é cobrado pelo **nível de dificuldade**. Perguntar laminação ali
 * duplicaria dois controles que já existem — e não há R$/m² laminado de vinil
 * de recorte na tabela para sustentar a resposta.
 */

/** Espera depois da última tecla antes de abrir — ver proteção 1 acima. */
const ESPERA_MS = 700;

export interface RespostasAdesivo {
  /**
   * SIM para laminação. Na aba Adesivos isso **troca o tipo** (Adesivo Impresso
   * ↔ Adesivo Impresso Laminado), não soma adicional — ver `PAR_LAMINACAO` no
   * `AdesivoManualCalculator`.
   */
  laminado: boolean;
  /** SIM para instalação externa (o valor vem em `instalacaoValor`). */
  instalacao: boolean;
  /** R$ fechado da instalação escolhida; 0 quando `instalacao` é false. */
  instalacaoValor: number;
}

/**
 * Estado das perguntas. `chaveMedida` é a medida inteira em texto (ou `null`
 * quando ainda está incompleta): muda a cada tecla, o que reinicia a espera, e
 * virar `null` zera as respostas.
 */
export const usePerguntasAdesivo = (chaveMedida: string | null) => {
  const [respostas, setRespostas] = useState<RespostasAdesivo | null>(null);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (chaveMedida === null) {
      // medida apagada = outro orçamento: as respostas anteriores não valem
      setRespostas(null);
      setAberto(false);
      return;
    }
    if (respostas) return;
    const t = setTimeout(() => setAberto(true), ESPERA_MS);
    return () => clearTimeout(t);
  }, [chaveMedida, respostas]);

  return { respostas, setRespostas, aberto, setAberto };
};

const SimNao: React.FC<{
  valor: boolean | null;
  onChange: (v: boolean) => void;
  nome: string;
}> = ({ valor, onChange, nome }) => (
  <div className="grid grid-cols-2 gap-2">
    <OptionChip
      active={valor === true}
      variant="indigo"
      onClick={() => onChange(true)}
      aria-label={`${nome}: sim`}
    >
      <span className="font-medium">Sim</span>
    </OptionChip>
    <OptionChip
      active={valor === false}
      variant="indigo"
      onClick={() => onChange(false)}
      aria-label={`${nome}: não`}
    >
      <span className="font-medium">Não</span>
    </OptionChip>
  </div>
);

interface DialogProps {
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  /** o tipo selecionado tem par laminado na tabela? (só aí a pergunta cabe) */
  perguntaLaminacao: boolean;
  /** valores pré-fixados de instalação, vindos de Configurações */
  valoresInstalacao: number[];
  /** respostas atuais, para reabrir já preenchido */
  respostas: RespostasAdesivo | null;
  onConfirmar: (r: RespostasAdesivo) => void;
}

export const PerguntasAdesivoDialog: React.FC<DialogProps> = ({
  aberto,
  onOpenChange,
  perguntaLaminacao,
  valoresInstalacao,
  respostas,
  onConfirmar,
}) => {
  const [lam, setLam] = useState<boolean | null>(null);
  const [inst, setInst] = useState<boolean | null>(null);
  const [valor, setValor] = useState<number | null>(null);

  // Ao abrir, parte das respostas atuais (reabriu para rever) ou em branco.
  useEffect(() => {
    if (!aberto) return;
    setLam(respostas ? respostas.laminado : null);
    setInst(respostas ? respostas.instalacao : null);
    setValor(respostas && respostas.instalacaoValor > 0 ? respostas.instalacaoValor : null);
  }, [aberto, respostas]);

  /*
   * Nada de resposta assumida: enquanto faltar uma, o botão fica desligado.
   * Pré-selecionar "Não" faria o vendedor confirmar sem ler, que é o mesmo
   * que não ter perguntado.
   */
  const completo =
    (!perguntaLaminacao || lam !== null) && inst !== null && (!inst || valor !== null);

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Antes do preço</DialogTitle>
          <DialogDescription>
            {perguntaLaminacao
              ? 'Duas perguntas que mudam o valor da tabela. Responda para ver o orçamento.'
              : 'Uma pergunta que muda o valor da tabela. Responda para ver o orçamento.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {perguntaLaminacao && (
            <div>
              <p className="text-sm font-medium text-gray-900 mb-1">É laminado?</p>
              <p className="text-xs text-gray-500 mb-2">
                Laminação brilho ou fosco sobre a impressão — troca o tipo e o preço por m².
              </p>
              <SimNao valor={lam} onChange={setLam} nome="Laminado" />
            </div>
          )}

          <div>
            <p className="text-sm font-medium text-gray-900 mb-1">Vai ter instalação externa?</p>
            <p className="text-xs text-gray-500 mb-2">
              Aplicação feita por nós no local. Não se confunde com o deslocamento, que é só o
              custo de chegar até lá.
            </p>
            <SimNao
              valor={inst}
              onChange={(v) => {
                setInst(v);
                if (!v) setValor(null);
              }}
              nome="Instalação"
            />

            {inst && (
              <div className="mt-3">
                <p className="text-xs text-gray-500 mb-2">Valor da instalação</p>
                {valoresInstalacao.length === 0 ? (
                  <p className="text-xs text-amber-600">
                    Nenhum valor de instalação cadastrado — preencha em Configurações &gt; Produtos
                    &gt; Adesivos.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {valoresInstalacao.map((v) => (
                      <OptionChip
                        key={v}
                        active={valor === v}
                        variant="indigo"
                        onClick={() => setValor(v)}
                      >
                        <span className="font-medium tabular-nums">{formatCurrency(v)}</span>
                      </OptionChip>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            disabled={!completo}
            onClick={() =>
              onConfirmar({
                laminado: !!lam,
                instalacao: !!inst,
                instalacaoValor: inst && valor ? valor : 0,
              })
            }
            className="w-full"
          >
            Ver preço
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/**
 * O que foi respondido, à vista enquanto o orçamento é montado. Existe para o
 * vendedor conferir (e explicar ao cliente) sem reabrir a janela — e para ele
 * descobrir sozinho por que o preço mudou de patamar.
 */
export const ResumoRespostas: React.FC<{
  respostas: RespostasAdesivo;
  mostrarLaminacao: boolean;
  onAlterar: () => void;
}> = ({ respostas, mostrarLaminacao, onAlterar }) => (
  <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
    <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />
    <div className="min-w-0 flex-1 text-sm">
      <span className="text-gray-500">Perguntas do orçamento: </span>
      {mostrarLaminacao && (
        <span className="text-gray-900">
          laminado <strong>{respostas.laminado ? 'sim' : 'não'}</strong> ·{' '}
        </span>
      )}
      <span className="text-gray-900">
        instalação{' '}
        <strong>
          {respostas.instalacao ? formatCurrency(respostas.instalacaoValor) : 'não'}
        </strong>
      </span>
    </div>
    <button
      type="button"
      onClick={onAlterar}
      className="shrink-0 text-xs font-medium text-blue-600 hover:underline"
    >
      <Pencil className="mr-1 inline h-3 w-3" />
      Alterar
    </button>
  </div>
);

/**
 * Troca do valor da instalação sem reabrir a janela. Só aparece quando a
 * resposta foi SIM — quando é "não", a tela fica exatamente como era antes
 * destas perguntas existirem.
 */
export const InstalacaoBox: React.FC<{
  valores: number[];
  valor: number;
  onChange: (v: number) => void;
}> = ({ valores, valor, onChange }) => (
  <div>
    <label className="mb-3 block text-sm font-medium text-gray-700">Instalação externa</label>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
      {valores.map((v) => (
        <OptionChip key={v} active={valor === v} variant="indigo" onClick={() => onChange(v)}>
          <span className="font-medium tabular-nums">{formatCurrency(v)}</span>
        </OptionChip>
      ))}
    </div>
    <p className="mt-2 text-xs text-gray-500">
      Valor fechado do serviço, por orçamento — não multiplica pela quantidade. Editável em
      Configurações.
    </p>
  </div>
);
