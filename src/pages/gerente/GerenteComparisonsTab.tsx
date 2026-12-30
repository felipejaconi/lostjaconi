import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Download, ArrowLeftRight } from "lucide-react";
import {
  GerenteOverviewData,
  formatDatePt,
  formatDelta,
  formatEur,
  formatEurCompact,
} from "./types";
import { exportTablePdf } from "./exportUtils";

interface Props {
  data: GerenteOverviewData;
}

export default function GerenteComparisonsTab({ data }: Props) {
  const commercialStores = useMemo(
    () => data.stores.filter((s) => !s.isInternal),
    [data.stores]
  );

  const [mode, setMode] = useState<"lojas" | "periodos">("lojas");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    commercialStores.slice(0, 4).map((s) => s.id)
  );
  const [metric, setMetric] = useState<"vendasFechos" | "comprasArmazem" | "foodCostPct" | "despesasFinanceiro" | "receberAberto">("vendasFechos");

  const toggleStore = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const selectedStores = useMemo(
    () => commercialStores.filter((s) => selectedIds.includes(s.id)),
    [commercialStores, selectedIds]
  );

  const metricLabel: Record<typeof metric, string> = {
    vendasFechos: "Vendas (Fechos)",
    comprasArmazem: "Compras Armazém",
    foodCostPct: "Food Cost (%)",
    despesasFinanceiro: "Despesas Financeiras",
    receberAberto: "A Receber (Aberto)",
  };

  const chartStores = useMemo(() => {
    const base = selectedStores.length ? selectedStores : commercialStores.slice(0, 4);
    return base.map((s) => ({
      name: s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name,
      fullName: s.name,
      atual: s[metric],
      anterior:
        metric === "vendasFechos"
          ? s.vendasCompare
          : metric === "comprasArmazem"
          ? s.comprasArmazemCompare
          : metric === "foodCostPct"
          ? s.foodCostCompare
          : metric === "despesasFinanceiro"
          ? s.despesasFinanceiroCompare
          : 0,
    }));
  }, [selectedStores, commercialStores, metric]);

  const periodRows = useMemo(() => {
    return commercialStores.map((s) => ({
      name: s.name,
      vendasCurr: s.vendasFechos,
      vendasPrev: s.vendasCompare,
      vendasDelta: s.vendasDeltaPct,
      comprasCurr: s.comprasArmazem,
      comprasPrev: s.comprasArmazemCompare,
      comprasDelta: s.comprasDeltaPct,
      fcCurr: s.foodCostPct,
      fcPrev: s.foodCostCompare,
      fcDelta: s.foodCostDeltaPp,
    }));
  }, [commercialStores]);

  const handleExportPdf = () => {
    if (mode === "lojas") {
      exportTablePdf({
        title: "Comparativo Entre Lojas",
        subtitle: `${formatDatePt(data.period.startDate)} a ${formatDatePt(data.period.endDate)}`,
        headers: ["Loja", "Vendas", "Compras", "Food Cost", "Desp. Fin.", "Ticket Médio", "MB %", "Uber %", "A Receber"],
        rows: selectedStores.map((s) => [
          s.name,
          formatEur(s.vendasFechos),
          formatEur(s.comprasArmazem),
          `${s.foodCostPct.toFixed(1)}%`,
          formatEur(s.despesasFinanceiro),
          formatEur(s.ticketMedio),
          `${s.mbPct.toFixed(1)}%`,
          `${s.uberPct.toFixed(1)}%`,
          formatEur(s.receberAberto),
        ]),
        filename: "comparativo_lojas_lostwind",
        numericColumns: [1, 2, 3, 4, 5, 6, 7, 8],
      });
    } else {
      exportTablePdf({
        title: "Comparativo de Períodos",
        subtitle: `${formatDatePt(data.period.startDate)}–${formatDatePt(data.period.endDate)} vs ${formatDatePt(data.comparePeriod.startDate)}–${formatDatePt(data.comparePeriod.endDate)}`,
        headers: ["Loja", "Vendas Atual", "Vendas Ant.", "Var. %", "Compras Atual", "Compras Ant.", "FC Atual", "FC Ant.", "Var. p.p."],
        rows: periodRows.map((r) => [
          r.name,
          formatEur(r.vendasCurr),
          formatEur(r.vendasPrev),
          formatDelta(r.vendasDelta),
          formatEur(r.comprasCurr),
          formatEur(r.comprasPrev),
          `${r.fcCurr.toFixed(1)}%`,
          `${r.fcPrev.toFixed(1)}%`,
          r.fcDelta !== null ? formatDelta(r.fcDelta, " p.p.") : "—",
        ]),
        filename: "comparativo_periodos_lostwind",
        numericColumns: [1, 2, 3, 4, 5, 6, 7, 8],
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-zinc-900 border border-zinc-800 rounded-lg p-1">
          <button
            onClick={() => setMode("lojas")}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === "lojas"
                ? "bg-[#f9e100] text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Loja vs. Loja
          </button>
          <button
            onClick={() => setMode("periodos")}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === "periodos"
                ? "bg-[#f9e100] text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Período Atual vs. Anterior
          </button>
        </div>

        <button
          onClick={handleExportPdf}
          className="px-3.5 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Download size={14} /> Exportar PDF
        </button>
      </div>

      {mode === "lojas" && (
        <>
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-semibold text-white">
                  Selecionar Unidades e Indicador
                </h2>
                <p className="text-xs text-zinc-400">
                  Compare lado a lado qualquer combinação de lojas da rede
                </p>
              </div>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value as any)}
                className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="vendasFechos">Vendas (Fechos)</option>
                <option value="comprasArmazem">Compras Armazém</option>
                <option value="foodCostPct">Food Cost (%)</option>
                <option value="despesasFinanceiro">Despesas Financeiras</option>
                <option value="receberAberto">A Receber (Aberto)</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {commercialStores.map((s) => {
                const active = selectedIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => toggleStore(s.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-zinc-100 text-zinc-950 border-zinc-100"
                        : "bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:border-zinc-600 hover:text-zinc-200"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
              <button
                onClick={() => setSelectedIds(commercialStores.map((s) => s.id))}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
              >
                Selecionar todas
              </button>
            </div>

            <div className="h-[300px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartStores} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={{ stroke: "#27272a" }} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) =>
                      metric === "foodCostPct" ? `${v}%` : formatEurCompact(Number(v))
                    }
                    tick={{ fill: "#a1a1aa", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#18181b",
                      borderColor: "#3f3f46",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(value: any, name: any) => [
                      metric === "foodCostPct" ? `${Number(value).toFixed(1)}%` : formatEur(Number(value)),
                      name,
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="atual" name={`${metricLabel[metric]} (Atual)`} fill="#f9e100" radius={[4, 4, 0, 0]} />
                  {metric !== "receberAberto" && (
                    <Bar dataKey="anterior" name={`${metricLabel[metric]} (Comparativo)`} fill="#52525b" radius={[4, 4, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800">
              <h3 className="text-sm font-display font-semibold text-white">
                Matriz Comparativa das Lojas Selecionadas
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                    <th className="text-left px-5 py-3 font-semibold">Indicador</th>
                    {selectedStores.map((s) => (
                      <th key={s.id} className="text-right px-4 py-3 font-semibold whitespace-nowrap">
                        {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                  {[
                    { label: "Vendas (Fechos)", render: (s: any) => formatEur(s.vendasFechos) },
                    { label: "Variação vs Anterior", render: (s: any) => formatDelta(s.vendasDeltaPct) },
                    { label: "Compras Armazém", render: (s: any) => formatEur(s.comprasArmazem) },
                    { label: "Food Cost (%)", render: (s: any) => `${s.foodCostPct.toFixed(1)}%` },
                    { label: "Despesas Financeiras", render: (s: any) => formatEur(s.despesasFinanceiro) },
                    { label: "Pedidos / Ticket Médio", render: (s: any) => `${s.numPedidos} · ${formatEur(s.ticketMedio)}` },
                    { label: "Mix Multibanco", render: (s: any) => `${s.mbPct.toFixed(1)}%` },
                    { label: "Mix Dinheiro", render: (s: any) => `${s.dinheiroPct.toFixed(1)}%` },
                    { label: "Mix Uber Eats", render: (s: any) => `${s.uberPct.toFixed(1)}%` },
                    { label: "Diferença de Caixa", render: (s: any) => formatEur(s.difCaixa) },
                    { label: "Em Aberto (Cobrança)", render: (s: any) => formatEur(s.receberAberto) },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-zinc-800/30">
                      <td className="px-5 py-2.5 font-medium text-zinc-300 whitespace-nowrap">
                        {row.label}
                      </td>
                      {selectedStores.map((s) => (
                        <td key={s.id} className="px-4 py-2.5 text-right text-zinc-100 whitespace-nowrap">
                          {row.render(s)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {mode === "periodos" && (
        <div className="space-y-6">
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mb-4">
              <ArrowLeftRight size={14} className="text-amber-300" />
              <span>
                Período atual:{" "}
                <strong className="text-white">
                  {formatDatePt(data.period.startDate)} a {formatDatePt(data.period.endDate)}
                </strong>
              </span>
              <span className="text-zinc-600">·</span>
              <span>
                Comparativo:{" "}
                <strong className="text-zinc-200">
                  {formatDatePt(data.comparePeriod.startDate)} a {formatDatePt(data.comparePeriod.endDate)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: "Vendas Consolidadas",
                  curr: formatEur(data.kpis.vendasFechos),
                  prev: formatEur(data.compareKpis.vendasFechos),
                  delta: formatDelta(data.kpis.vendasDeltaPct),
                  good: (data.kpis.vendasDeltaPct ?? 0) >= 0,
                },
                {
                  label: "Compras Armazém",
                  curr: formatEur(data.kpis.comprasArmazem),
                  prev: formatEur(data.compareKpis.comprasArmazem),
                  delta: formatDelta(data.kpis.comprasDeltaPct),
                  good: true,
                },
                {
                  label: "Food Cost Global",
                  curr: `${data.kpis.foodCostPct.toFixed(1)}%`,
                  prev: `${data.compareKpis.foodCostPct.toFixed(1)}%`,
                  delta: data.kpis.foodCostDeltaPp !== null ? formatDelta(data.kpis.foodCostDeltaPp, " p.p.") : "—",
                  good: (data.kpis.foodCostDeltaPp ?? 0) <= 0,
                },
                {
                  label: "Despesas Financeiras",
                  curr: formatEur(data.kpis.despesasFinanceiro),
                  prev: formatEur(data.compareKpis.despesasFinanceiro),
                  delta: formatDelta(data.kpis.despesasDeltaPct),
                  good: (data.kpis.despesasDeltaPct ?? 0) <= 0,
                },
              ].map((card) => (
                <div key={card.label} className="bg-zinc-950/60 border border-zinc-800 rounded-lg p-4">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                    {card.label}
                  </div>
                  <div className="text-xl font-display font-bold text-white tabular-nums mt-1.5">
                    {card.curr}
                  </div>
                  <div className="flex items-center justify-between text-xs mt-1.5 tabular-nums">
                    <span className="text-zinc-500">Ant.: {card.prev}</span>
                    <span className={card.good ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold"}>
                      {card.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800">
              <h3 className="text-sm font-display font-semibold text-white">
                Evolução por Unidade Comercial
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                    <th className="text-left px-5 py-3 font-semibold">Loja</th>
                    <th className="text-right px-4 py-3 font-semibold">Vendas Atual</th>
                    <th className="text-right px-4 py-3 font-semibold">Vendas Ant.</th>
                    <th className="text-right px-4 py-3 font-semibold">Var.</th>
                    <th className="text-right px-4 py-3 font-semibold">Compras Atual</th>
                    <th className="text-right px-4 py-3 font-semibold">FC Atual</th>
                    <th className="text-right px-4 py-3 font-semibold">FC Ant.</th>
                    <th className="text-right px-5 py-3 font-semibold">Δ FC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                  {periodRows.map((r) => (
                    <tr key={r.name} className="hover:bg-zinc-800/30">
                      <td className="px-5 py-2.5 font-medium text-zinc-100 whitespace-nowrap">{r.name}</td>
                      <td className="px-4 py-2.5 text-right text-white font-medium whitespace-nowrap">{formatEur(r.vendasCurr)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-400 whitespace-nowrap">{formatEur(r.vendasPrev)}</td>
                      <td className={`px-4 py-2.5 text-right font-semibold whitespace-nowrap ${
                        r.vendasDelta === null ? "text-zinc-500" : r.vendasDelta >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}>
                        {formatDelta(r.vendasDelta)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-300 whitespace-nowrap">{formatEur(r.comprasCurr)}</td>
                      <td className="px-4 py-2.5 text-right text-white whitespace-nowrap">{r.fcCurr > 0 ? `${r.fcCurr.toFixed(1)}%` : "—"}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-400 whitespace-nowrap">{r.fcPrev > 0 ? `${r.fcPrev.toFixed(1)}%` : "—"}</td>
                      <td className={`px-5 py-2.5 text-right font-semibold whitespace-nowrap ${
                        r.fcDelta === null ? "text-zinc-500" : r.fcDelta <= 0 ? "text-emerald-400" : "text-amber-400"
                      }`}>
                        {r.fcDelta !== null ? formatDelta(r.fcDelta, " p.p.") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
