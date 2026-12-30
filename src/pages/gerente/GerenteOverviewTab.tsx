import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
} from "lucide-react";
import {
  GerenteOverviewData,
  formatDatePt,
  formatDelta,
  formatEur,
  formatEurCompact,
} from "./types";

interface Props {
  data: GerenteOverviewData;
  onNavigateTab: (tab: "comparacoes" | "rankings" | "cobrancas" | "slides") => void;
}

export default function GerenteOverviewTab({ data, onNavigateTab }: Props) {
  const { kpis, comparePeriod, monthlySeries, dailySeries, paymentChannels, insights, stores } = data;
  const commercialStores = stores.filter((s) => !s.isInternal);

  const primaryKpis = [
    {
      label: "Vendas (Fechos)",
      value: formatEur(kpis.vendasFechos),
      delta: formatDelta(kpis.vendasDeltaPct),
      sub: `vs ${formatDatePt(comparePeriod.startDate)}–${formatDatePt(comparePeriod.endDate)}`,
      tone: (kpis.vendasDeltaPct ?? 0) >= 0 ? "positive" : "danger",
      up: (kpis.vendasDeltaPct ?? 0) >= 0,
    },
    {
      label: "Compras Armazém",
      value: formatEur(kpis.comprasArmazem),
      delta: formatDelta(kpis.comprasDeltaPct),
      sub: `${kpis.numPedidos} pedidos · Ticket ${formatEur(kpis.ticketMedioPedido)}`,
      tone: "neutral",
      up: (kpis.comprasDeltaPct ?? 0) >= 0,
    },
    {
      label: "Food Cost Global",
      value: `${kpis.foodCostPct.toFixed(1)}%`,
      delta: kpis.foodCostDeltaPp !== null ? formatDelta(kpis.foodCostDeltaPp, " p.p.") : "—",
      sub: "Compras armazém / Vendas",
      tone: kpis.foodCostPct > 42 ? "danger" : kpis.foodCostPct > 35 ? "warning" : "positive",
      up: (kpis.foodCostDeltaPp ?? 0) <= 0,
    },
    {
      label: "Despesas Financeiras",
      value: formatEur(kpis.despesasFinanceiro),
      delta: formatDelta(kpis.despesasDeltaPct),
      sub: `IVA Crédito: ${formatEurCompact(kpis.ivaCredito)}`,
      tone: "neutral",
      up: (kpis.despesasDeltaPct ?? 0) <= 0,
    },
    {
      label: "A Receber (Lojas)",
      value: formatEur(kpis.totalReceberAberto),
      delta: `${formatEurCompact(kpis.totalReceberVencido)} vencido`,
      sub: "Pedidos prontos / entregues",
      tone: kpis.totalReceberAberto > 0 ? "warning" : "positive",
      up: false,
      action: () => onNavigateTab("cobrancas"),
    },
    {
      label: "A Pagar (Fornecedores)",
      value: formatEur(kpis.totalPagarVencido),
      delta: `Aberto: ${formatEurCompact(kpis.totalPagarAberto)}`,
      sub: "Faturas vencidas no período",
      tone: kpis.totalPagarVencido > 0 ? "danger" : "positive",
      up: false,
    },
  ];

  const toneText = (tone: string) => {
    if (tone === "positive") return "text-emerald-400";
    if (tone === "warning") return "text-amber-400";
    if (tone === "danger") return "text-red-400";
    return "text-zinc-400";
  };

  return (
    <div className="space-y-6">
      {/* KPI Grid - single clean elevation with hairline border */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {primaryKpis.map((kpi) => (
          <div
            key={kpi.label}
            onClick={kpi.action}
            className={`bg-zinc-900/70 border border-zinc-800 rounded-xl p-5 transition-colors ${
              kpi.action ? "cursor-pointer hover:border-zinc-600" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {kpi.label}
              </span>
              <span className={`text-xs font-semibold tabular-nums flex items-center gap-1 ${toneText(kpi.tone)}`}>
                {kpi.delta !== "—" && kpi.label.includes("Vendas") && (
                  kpi.up ? <TrendingUp size={13} /> : <TrendingDown size={13} />
                )}
                {kpi.delta}
              </span>
            </div>
            <div className="text-2xl font-display font-bold text-white tabular-nums tracking-tight">
              {kpi.value}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-500 tabular-nums">
              <span>{kpi.sub}</span>
              {kpi.action && (
                <span className="text-amber-300 flex items-center gap-1 font-medium">
                  Abrir <ArrowRight size={12} />
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main Executive Chart + Payment Channels */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-zinc-900/70 border border-zinc-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-white">
                Evolução Mensal Consolidada
              </h2>
              <p className="text-xs text-zinc-400">
                Vendas reais de caixa vs. compras no armazém e despesas financeiras (6 meses)
              </p>
            </div>
            <button
              onClick={() => onNavigateTab("comparacoes")}
              className="text-xs text-zinc-300 hover:text-amber-300 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              Comparar períodos <ArrowRight size={13} />
            </button>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={{ stroke: "#27272a" }} tickLine={false} />
                <YAxis tickFormatter={(v) => formatEurCompact(Number(v))} tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181b",
                    borderColor: "#3f3f46",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#f4f4f5",
                  }}
                  formatter={(value: any, name: any) => [formatEur(Number(value)), name]}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }} />
                <Bar dataKey="vendas" name="Vendas (Fechos)" fill="#f9e100" radius={[4, 4, 0, 0]} />
                <Bar dataKey="comprasArmazem" name="Compras Armazém" fill="#e31e24" radius={[4, 4, 0, 0]} />
                <Bar dataKey="despesasFinanceiro" name="Despesas Fin." fill="#52525b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Channels & Secondary Metrics */}
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              Mix de Recebimento
            </h2>
            <p className="text-xs text-zinc-400 mb-4">
              Distribuição real dos fechos de caixa no período
            </p>
            {paymentChannels.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">
                Sem fechos de caixa registados neste período.
              </p>
            ) : (
              <div className="space-y-3.5">
                {paymentChannels.map((ch, idx) => {
                  const barColors = ["bg-[#f9e100]", "bg-emerald-500", "bg-zinc-400", "bg-[#e31e24]"];
                  return (
                    <div key={ch.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-200 font-medium">{ch.name}</span>
                        <span className="text-zinc-400 tabular-nums">
                          {formatEur(ch.value)} · <strong className="text-white">{ch.pct.toFixed(1)}%</strong>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                          style={{ width: `${Math.max(2, ch.pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-zinc-800 pt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-zinc-500">Capital em Stock</div>
              <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
                {formatEur(kpis.capitalStock)}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Lojas Ativas</div>
              <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
                {kpis.numLojasAtivas} / {kpis.totalLojas}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Diferença Caixa</div>
              <div
                className={`text-sm font-semibold tabular-nums mt-0.5 ${
                  kpis.difCaixaTotal < 0 ? "text-amber-400" : "text-zinc-200"
                }`}
              >
                {formatEur(kpis.difCaixaTotal)}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">IVA Débito</div>
              <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
                {formatEur(kpis.ivaDebito)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Daily Trend & Executive Insights */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-zinc-900/70 border border-zinc-800 rounded-xl p-5">
          <h2 className="text-base font-display font-semibold text-white">
            Ritmo Diário do Período
          </h2>
          <p className="text-xs text-zinc-400 mb-4">
            Vendas registadas vs. pedidos faturados pelo armazém dia a dia
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gVendas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f9e100" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#f9e100" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gCompras" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e31e24" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#e31e24" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={{ stroke: "#27272a" }} tickLine={false} minTickGap={18} />
                <YAxis tickFormatter={(v) => formatEurCompact(Number(v))} tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181b",
                    borderColor: "#3f3f46",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value: any, name: any) => [formatEur(Number(value)), name]}
                />
                <Area type="monotone" dataKey="vendas" name="Vendas" stroke="#f9e100" strokeWidth={2} fill="url(#gVendas)" />
                <Area type="monotone" dataKey="comprasArmazem" name="Compras" stroke="#e31e24" strokeWidth={2} fill="url(#gCompras)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Auto-computed Insights */}
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-semibold text-white">
              Diagnóstico Rápido
            </h2>
            <button
              onClick={() => onNavigateTab("slides")}
              className="text-xs text-amber-300 hover:text-amber-200 font-medium whitespace-nowrap shrink-0"
            >
              Gerar slides
            </button>
          </div>
          {insights.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center">
              Sem alertas automáticos para este período.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-800/80">
              {insights.slice(0, 5).map((item, i) => (
                <li key={i} className="py-3 first:pt-0 last:pb-0 flex gap-3 items-start">
                  <div className="mt-0.5 shrink-0">
                    {item.tone === "positive" ? (
                      <CheckCircle2 size={15} className="text-emerald-400" />
                    ) : item.tone === "danger" || item.tone === "warning" ? (
                      <AlertTriangle
                        size={15}
                        className={item.tone === "danger" ? "text-red-400" : "text-amber-400"}
                      />
                    ) : (
                      <Info size={15} className="text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-100">{item.title}</div>
                    <div className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                      {item.detail}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Compact Store Snapshot Table */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              Resumo por Unidade Comercial
            </h2>
            <p className="text-xs text-zinc-400">
              Vendas de fecho, compras no armazém, food cost e saldos em aberto
            </p>
          </div>
          <button
            onClick={() => onNavigateTab("rankings")}
            className="text-xs text-zinc-300 hover:text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Ver rankings completos <ArrowRight size={13} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                <th className="text-left font-semibold px-5 py-3">Loja</th>
                <th className="text-right font-semibold px-4 py-3">Vendas</th>
                <th className="text-right font-semibold px-4 py-3">Var.</th>
                <th className="text-right font-semibold px-4 py-3">Compras</th>
                <th className="text-right font-semibold px-4 py-3">Food Cost</th>
                <th className="text-right font-semibold px-4 py-3">Desp. Fin.</th>
                <th className="text-right font-semibold px-5 py-3">A Receber</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {commercialStores.map((s) => (
                <tr key={s.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="px-5 py-2.5 font-medium text-zinc-100 whitespace-nowrap">
                    {s.name}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-white font-medium whitespace-nowrap">
                    {formatEur(s.vendasFechos)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right tabular-nums text-xs font-semibold whitespace-nowrap ${
                      s.vendasDeltaPct === null
                        ? "text-zinc-500"
                        : s.vendasDeltaPct >= 0
                        ? "text-emerald-400"
                        : "text-red-400"
                    }`}
                  >
                    {formatDelta(s.vendasDeltaPct)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-zinc-300 whitespace-nowrap">
                    {formatEur(s.comprasArmazem)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap ${
                      s.foodCostPct > 42
                        ? "text-red-400"
                        : s.foodCostPct > 35
                        ? "text-amber-400"
                        : s.foodCostPct > 0
                        ? "text-emerald-400"
                        : "text-zinc-500"
                    }`}
                  >
                    {s.vendasFechos > 0 ? `${s.foodCostPct.toFixed(1)}%` : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-zinc-300 whitespace-nowrap">
                    {formatEur(s.despesasFinanceiro)}
                  </td>
                  <td
                    className={`px-5 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap ${
                      s.receberAberto > 0 ? "text-amber-400" : "text-zinc-500"
                    }`}
                  >
                    {formatEur(s.receberAberto)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
