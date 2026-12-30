import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Download,
  RefreshCw,
} from "lucide-react";
import {
  CobrancaStoreSummary,
  GerenteCobrancasData,
  formatDatePt,
  formatEur,
} from "./types";
import { buildCobrancaMessage, exportCobrancasPdf } from "./exportUtils";

interface Props {
  data: GerenteCobrancasData | null;
  loading: boolean;
  statusFilter: string;
  lojaFilter: string;
  onStatusChange: (status: string) => void;
  onLojaChange: (lojaId: string) => void;
  onRefresh: () => void;
}

export default function GerenteCobrancasTab({
  data,
  loading,
  statusFilter,
  lojaFilter,
  onStatusChange,
  onLojaChange,
  onRefresh,
}: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (store: CobrancaStoreSummary) => {
    try {
      const msg = buildCobrancaMessage(store);
      await navigator.clipboard.writeText(msg);
      setCopiedId(store.lojaId);
      setTimeout(() => setCopiedId((curr) => (curr === store.lojaId ? null : curr)), 2500);
    } catch {
      setCopiedId(null);
    }
  };

  const urgenciaClass = (u: string) => {
    if (u === "critica") return "text-red-400";
    if (u === "alta") return "text-amber-400";
    if (u === "media") return "text-yellow-300";
    return "text-zinc-400";
  };

  const urgenciaLabel = (u: string) => {
    if (u === "critica") return "Crítica";
    if (u === "alta") return "Alta";
    if (u === "media") return "Atenção";
    return "Normal";
  };

  const filterLabel =
    statusFilter === "critico"
      ? "Somente > 30 dias"
      : statusFilter === "vencido"
      ? "Somente > 7 dias"
      : "Todos em aberto";

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-zinc-900/70 border border-zinc-800 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-zinc-900/70 border border-zinc-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-400">
        Não foi possível carregar os dados de cobrança.
      </div>
    );
  }

  const agingBuckets = [
    { key: "0-7", ...data.aging.atual_0_7, tone: "text-zinc-100" },
    { key: "8-15", ...data.aging.atraso_8_15, tone: "text-amber-300" },
    { key: "16-30", ...data.aging.atraso_16_30, tone: "text-amber-400" },
    { key: "30+", ...data.aging.critico_30_mais, tone: "text-red-400" },
  ];

  return (
    <div className="space-y-6">
      {/* Aging & Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
            Total em Aberto
          </div>
          <div className="text-xl font-display font-bold text-white tabular-nums mt-1">
            {formatEur(data.summary.totalGeralAberto)}
          </div>
          <div className="text-xs text-zinc-500 mt-1 tabular-nums">
            {data.summary.numPedidosAbertos} pedidos · {data.summary.numLojasDevedoras} lojas
          </div>
        </div>
        {agingBuckets.map((b) => (
          <div key={b.key} className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
              {b.label}
            </div>
            <div className={`text-xl font-display font-bold tabular-nums mt-1 ${b.tone}`}>
              {formatEur(b.valor)}
            </div>
            <div className="text-xs text-zinc-500 mt-1 tabular-nums">
              {b.count} pedido(s)
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-zinc-900 border border-zinc-800 rounded-lg p-1">
            {[
              { id: "aberto", label: "Todos" },
              { id: "vencido", label: "> 7 dias" },
              { id: "critico", label: "> 30 dias" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => onStatusChange(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === f.id
                    ? "bg-[#f9e100] text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={lojaFilter}
            onChange={(e) => onLojaChange(e.target.value)}
            className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
          >
            <option value="">Todas as lojas</option>
            {data.lojas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500 tabular-nums hidden md:inline mr-2">
            Recebido (30d): <strong className="text-emerald-400">{formatEur(data.summary.recebidoUltimos30d)}</strong>
          </span>
          <button
            onClick={onRefresh}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Atualizar
          </button>
          <button
            onClick={() => exportCobrancasPdf(data, filterLabel)}
            className="px-3.5 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download size={14} /> PDF Cobranças
          </button>
        </div>
      </div>

      {/* Store Summary Table with Expandable Orders */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
        {data.resumoPorLoja.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-400">
            Nenhum pedido em aberto para o filtro selecionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                  <th className="w-10 px-4 py-3" />
                  <th className="text-left px-3 py-3 font-semibold">Loja</th>
                  <th className="text-right px-4 py-3 font-semibold">Pedidos</th>
                  <th className="text-right px-4 py-3 font-semibold">Mais Antigo</th>
                  <th className="text-right px-4 py-3 font-semibold">Atraso Máx.</th>
                  <th className="text-right px-4 py-3 font-semibold">Subtotal</th>
                  <th className="text-right px-4 py-3 font-semibold">IVA</th>
                  <th className="text-right px-4 py-3 font-semibold">Total c/ IVA</th>
                  <th className="text-center px-4 py-3 font-semibold">Prioridade</th>
                  <th className="text-right px-5 py-3 font-semibold">Mensagem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                {data.resumoPorLoja.map((store) => {
                  const isOpen = expandedId === store.lojaId;
                  return (
                    <React.Fragment key={store.lojaId}>
                      <tr
                        className="hover:bg-zinc-800/35 cursor-pointer transition-colors"
                        onClick={() => setExpandedId(isOpen ? null : store.lojaId)}
                      >
                        <td className="px-4 py-3 text-zinc-500">
                          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </td>
                        <td className="px-3 py-3 font-medium text-white whitespace-nowrap">
                          <div>{store.lojaNome}</div>
                          {store.managerName && (
                            <div className="text-[11px] text-zinc-500 font-normal">
                              Resp.: {store.managerName}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-zinc-200">{store.numPedidos}</td>
                        <td className="px-4 py-3 text-right text-zinc-400 whitespace-nowrap">
                          {formatDatePt(store.pedidoMaisAntigo)}
                        </td>
                        <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${urgenciaClass(store.urgencia)}`}>
                          {store.maiorAtrasoDias} dias
                        </td>
                        <td className="px-4 py-3 text-right text-zinc-300 whitespace-nowrap">
                          {formatEur(store.subtotal)}
                        </td>
                        <td className="px-4 py-3 text-right text-zinc-400 whitespace-nowrap">
                          {formatEur(store.iva)}
                        </td>
                        <td className="px-4 py-3 text-right text-white font-bold whitespace-nowrap">
                          {formatEur(store.totalComIva)}
                        </td>
                        <td className={`px-4 py-3 text-center font-semibold uppercase text-[10px] tracking-wider ${urgenciaClass(store.urgencia)}`}>
                          {urgenciaLabel(store.urgencia)}
                        </td>
                        <td
                          className="px-5 py-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => handleCopy(store)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[11px] font-semibold transition-colors"
                            title="Copiar mensagem de cobrança formatada (WhatsApp/Email)"
                          >
                            {copiedId === store.lojaId ? (
                              <>
                                <Check size={12} className="text-emerald-400" /> Copiado
                              </>
                            ) : (
                              <>
                                <Copy size={12} /> Cobrar
                              </>
                            )}
                          </button>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-zinc-950/70">
                          <td colSpan={10} className="px-6 py-4">
                            <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold mb-2">
                              Detalhe dos pedidos em aberto — {store.lojaNome}
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b border-zinc-800 text-zinc-500">
                                    <th className="text-left py-2 pr-4 font-medium">Pedido</th>
                                    <th className="text-left py-2 px-3 font-medium">Data</th>
                                    <th className="text-left py-2 px-3 font-medium">Estado</th>
                                    <th className="text-right py-2 px-3 font-medium">Itens</th>
                                    <th className="text-right py-2 px-3 font-medium">Dias</th>
                                    <th className="text-right py-2 px-3 font-medium">Subtotal</th>
                                    <th className="text-right py-2 px-3 font-medium">IVA</th>
                                    <th className="text-right py-2 pl-3 font-medium">Total c/ IVA</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800/60 tabular-nums">
                                  {store.pedidos.map((p) => (
                                    <tr key={String(p.id)}>
                                      <td className="py-2 pr-4 font-medium text-zinc-200">#{p.id}</td>
                                      <td className="py-2 px-3 text-zinc-400">{formatDatePt(p.data)}</td>
                                      <td className="py-2 px-3 uppercase text-[10px] text-zinc-400">{p.status}</td>
                                      <td className="py-2 px-3 text-right text-zinc-400">{p.numItens}</td>
                                      <td className={`py-2 px-3 text-right font-semibold ${
                                        p.diasAberto > 30 ? "text-red-400" : p.diasAberto > 15 ? "text-amber-400" : "text-zinc-300"
                                      }`}>{p.diasAberto} d</td>
                                      <td className="py-2 px-3 text-right text-zinc-300">{formatEur(p.subtotal)}</td>
                                      <td className="py-2 px-3 text-right text-zinc-400">{formatEur(p.iva)}</td>
                                      <td className="py-2 pl-3 text-right text-white font-semibold">{formatEur(p.totalComIva)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
