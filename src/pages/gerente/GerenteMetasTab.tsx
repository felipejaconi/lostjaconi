import React, { useEffect, useMemo, useState } from "react";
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
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Save,
  Search,
  Sparkles,
} from "lucide-react";
import api from "../../lib/api";
import {
  GerenteGoalsData,
  GerenteOverviewData,
  StoreGoal,
  formatDatePt,
  formatEur,
  formatEurCompact,
} from "./types";
import { exportCsv, exportTablePdf } from "./exportUtils";

interface Props {
  overview: GerenteOverviewData;
  goals: GerenteGoalsData | null;
  loading: boolean;
  onGoalsChange: (next: GerenteGoalsData) => void;
}

type StatusFilter = "todas" | "atingida" | "proxima" | "abaixo" | "sem_meta";

function defaultGoal(lojaId: string): StoreGoal {
  return {
    lojaId,
    metaVendas: 0,
    metaFoodCostPct: 35,
    metaResultado: 0,
    metaMaxAtrasoDias: 15,
    observacao: "",
  };
}

function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return "";
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(monthKey: string): string {
  const months = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];
  const [yStr, mStr] = monthKey.split("-");
  const m = Number(mStr);
  if (!yStr || !m || m < 1 || m > 12) return monthKey;
  return `${months[m - 1]} ${yStr}`;
}

export default function GerenteMetasTab({
  overview,
  goals,
  loading,
  onGoalsChange,
}: Props) {
  const monthKey = String(overview.period.startDate || "").slice(0, 7);
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const commercialStores = useMemo(
    () => overview.stores.filter((s) => !s.isInternal),
    [overview.stores]
  );

  const [draftGoals, setDraftGoals] = useState<Record<string, StoreGoal>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todas");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const monthSaved = goals?.metasPorMes?.[monthKey];
    const fallbackSaved = goals?.metasPorLoja || {};
    const map: Record<string, StoreGoal> = {};
    for (const s of commercialStores) {
      const src = monthSaved?.[s.id] || fallbackSaved[s.id];
      map[s.id] = src
        ? {
            lojaId: s.id,
            metaVendas: Number(src.metaVendas || 0),
            metaFoodCostPct: Number(src.metaFoodCostPct ?? 35),
            metaResultado: Number(src.metaResultado || 0),
            metaMaxAtrasoDias: Number(src.metaMaxAtrasoDias ?? 15),
            observacao: src.observacao || "",
          }
        : defaultGoal(s.id);
    }
    setDraftGoals(map);
    setDirty(false);
    setSaveError(null);
  }, [goals, commercialStores, monthKey]);

  const updateField = <K extends keyof StoreGoal>(
    lojaId: string,
    field: K,
    value: StoreGoal[K]
  ) => {
    setDraftGoals((prev) => ({
      ...prev,
      [lojaId]: {
        ...(prev[lojaId] || defaultGoal(lojaId)),
        [field]: value,
      },
    }));
    setDirty(true);
    setSavedFeedback(false);
    setSaveError(null);
  };

  const hasPrevMonthSaved = Boolean(
    prevMonthKey &&
      goals?.metasPorMes?.[prevMonthKey] &&
      Object.keys(goals.metasPorMes[prevMonthKey]).length > 0
  );

  const handleCopyPreviousMonth = () => {
    const prevMap = goals?.metasPorMes?.[prevMonthKey];
    if (!prevMap) return;
    setDraftGoals((prev) => {
      const next = { ...prev };
      for (const s of commercialStores) {
        if (prevMap[s.id]) {
          next[s.id] = { ...prevMap[s.id], lojaId: s.id };
        }
      }
      return next;
    });
    setDirty(true);
    setSavedFeedback(false);
  };

  const handleSuggestTargets = () => {
    setDraftGoals((prev) => {
      const next = { ...prev };
      for (const s of commercialStores) {
        const base = s.vendasCompare > 0 ? s.vendasCompare : s.vendasFechos;
        const suggested = base > 0 ? Math.round((base * 1.1) / 50) * 50 : 0;
        const cur = next[s.id] || defaultGoal(s.id);
        next[s.id] = {
          ...cur,
          metaVendas: suggested > 0 ? suggested : cur.metaVendas,
        };
      }
      return next;
    });
    setDirty(true);
    setSavedFeedback(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await api.put<GerenteGoalsData>("/gerente/metas", {
        monthKey,
        metasPorLoja: draftGoals,
      });
      onGoalsChange(res.data);
      setDirty(false);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);
    } catch (err: any) {
      setSaveError(
        err?.response?.data?.error || "Não foi possível guardar as metas."
      );
    } finally {
      setSaving(false);
    }
  };

  const enrichedRows = useMemo(() => {
    return commercialStores.map((s) => {
      const goal = draftGoals[s.id] || defaultGoal(s.id);
      const salesPct = goal.metaVendas > 0 ? (s.vendasFechos / goal.metaVendas) * 100 : null;
      const salesGap = goal.metaVendas > 0 ? s.vendasFechos - goal.metaVendas : null;

      let status: Exclude<StatusFilter, "todas"> = "sem_meta";
      if (salesPct !== null) {
        if (salesPct >= 100) status = "atingida";
        else if (salesPct >= 80) status = "proxima";
        else status = "abaixo";
      }

      const fcOk =
        s.vendasFechos > 0 && goal.metaFoodCostPct > 0
          ? s.foodCostPct <= goal.metaFoodCostPct
          : null;
      const resOk =
        goal.metaResultado !== 0 ? s.resultadoOperacional >= goal.metaResultado : null;
      const delayOk = s.maiorAtrasoDias <= goal.metaMaxAtrasoDias;

      return { store: s, goal, salesPct, salesGap, status, fcOk, resOk, delayOk };
    });
  }, [commercialStores, draftGoals]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows.filter((r) => {
      if (statusFilter !== "todas" && r.status !== statusFilter) return false;
      if (
        q &&
        !r.store.name.toLowerCase().includes(q) &&
        !(r.store.managerName || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enrichedRows, statusFilter, search]);

  const summary = useMemo(() => {
    let totalMetaVendas = 0;
    let totalRealVendasComMeta = 0;
    let countComMeta = 0;
    let countAtingida = 0;
    let countProxima = 0;
    let countAbaixo = 0;
    let countAtrasoAcima = 0;
    let fcTargetSum = 0;
    let fcTargetCount = 0;

    for (const r of enrichedRows) {
      if (r.goal.metaVendas > 0) {
        totalMetaVendas += r.goal.metaVendas;
        totalRealVendasComMeta += r.store.vendasFechos;
        countComMeta++;
      }
      if (r.status === "atingida") countAtingida++;
      else if (r.status === "proxima") countProxima++;
      else if (r.status === "abaixo") countAbaixo++;
      if (!r.delayOk) countAtrasoAcima++;
      if (r.goal.metaFoodCostPct > 0) {
        fcTargetSum += r.goal.metaFoodCostPct;
        fcTargetCount++;
      }
    }

    return {
      totalMetaVendas,
      totalRealVendasComMeta,
      globalPct: totalMetaVendas > 0 ? (totalRealVendasComMeta / totalMetaVendas) * 100 : null,
      countComMeta,
      countAtingida,
      countProxima,
      countAbaixo,
      countSemMeta: enrichedRows.length - countComMeta,
      countAtrasoAcima,
      avgFcTarget: fcTargetCount > 0 ? fcTargetSum / fcTargetCount : 35,
    };
  }, [enrichedRows]);

  const chartData = useMemo(() => {
    return enrichedRows
      .filter((r) => r.goal.metaVendas > 0 || r.store.vendasFechos > 0)
      .slice(0, 12)
      .map((r) => ({
        name:
          r.store.name.length > 14 ? `${r.store.name.slice(0, 13)}…` : r.store.name,
        Meta: r.goal.metaVendas,
        Realizado: r.store.vendasFechos,
      }));
  }, [enrichedRows]);

  const buildExport = () => ({
    headers: [
      "Loja",
      "Meta Vendas",
      "Realizado Vendas",
      "% Atingido",
      "Diferença (€)",
      "Meta FC %",
      "FC Atual %",
      "Meta Resultado",
      "Resultado Atual",
      "Atraso Máx. (d)",
      "Atraso Atual (d)",
      "Estado",
      "Observação",
    ],
    rows: filteredRows.map((r) => [
      r.store.name,
      formatEur(r.goal.metaVendas),
      formatEur(r.store.vendasFechos),
      r.salesPct !== null ? `${r.salesPct.toFixed(1)}%` : "—",
      r.salesGap !== null ? formatEur(r.salesGap) : "—",
      `${r.goal.metaFoodCostPct.toFixed(1)}%`,
      r.store.vendasFechos > 0 ? `${r.store.foodCostPct.toFixed(1)}%` : "—",
      r.goal.metaResultado !== 0 ? formatEur(r.goal.metaResultado) : "—",
      formatEur(r.store.resultadoOperacional),
      String(r.goal.metaMaxAtrasoDias),
      String(r.store.maiorAtrasoDias),
      r.status === "atingida"
        ? "ATINGIDA"
        : r.status === "proxima"
        ? "PRÓXIMA"
        : r.status === "abaixo"
        ? "ABAIXO"
        : "SEM META",
      r.goal.observacao || "",
    ]),
  });

  if (loading && !goals) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-zinc-900/70 border border-zinc-800 rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 bg-zinc-900/70 border border-zinc-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
            Meta Total de Vendas
          </div>
          <div className="text-xl font-display font-bold text-white tabular-nums mt-1">
            {summary.totalMetaVendas > 0 ? formatEur(summary.totalMetaVendas) : "Por definir"}
          </div>
          {summary.globalPct !== null ? (
            <div className="mt-2 space-y-1">
              <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    summary.globalPct >= 100
                      ? "bg-emerald-400"
                      : summary.globalPct >= 80
                      ? "bg-amber-400"
                      : "bg-red-400"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, summary.globalPct))}%` }}
                />
              </div>
              <div className="text-xs text-zinc-400 tabular-nums flex items-center justify-between">
                <span>Realizado: {formatEurCompact(summary.totalRealVendasComMeta)}</span>
                <span className="font-semibold text-white">
                  {summary.globalPct.toFixed(1)}%
                </span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-zinc-500 mt-1">
              Defina as metas na tabela abaixo
            </div>
          )}
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
            Lojas na Meta (Vendas)
          </div>
          <div className="text-xl font-display font-bold text-white tabular-nums mt-1">
            {summary.countAtingida} / {summary.countComMeta}
          </div>
          <div className="text-xs text-zinc-400 mt-1 tabular-nums">
            {summary.countProxima} próxima(s) · {summary.countAbaixo} abaixo ·{" "}
            {summary.countSemMeta} sem meta
          </div>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
            Food Cost Global vs. Meta
          </div>
          <div
            className={`text-xl font-display font-bold tabular-nums mt-1 ${
              overview.kpis.foodCostPct <= summary.avgFcTarget
                ? "text-emerald-400"
                : "text-red-400"
            }`}
          >
            {overview.kpis.foodCostPct.toFixed(1)}%
          </div>
          <div className="text-xs text-zinc-400 mt-1 tabular-nums">
            Meta média das lojas: {summary.avgFcTarget.toFixed(1)}%
          </div>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
            Cobranças Fora da Meta
          </div>
          <div
            className={`text-xl font-display font-bold tabular-nums mt-1 ${
              summary.countAtrasoAcima > 0 ? "text-amber-400" : "text-emerald-400"
            }`}
          >
            {summary.countAtrasoAcima}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            {summary.countAtrasoAcima > 0
              ? "Loja(s) acima do atraso máximo"
              : "Todas dentro do prazo limite"}
          </div>
        </div>
      </div>

      {/* Meta vs Realizado Chart */}
      {chartData.length > 0 && (
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-white">
                Meta vs. Realizado por Loja
              </h2>
              <p className="text-xs text-zinc-400 tabular-nums">
                Referência: {formatMonthLabel(monthKey)} · {formatDatePt(overview.period.startDate)} a{" "}
                {formatDatePt(overview.period.endDate)}
              </p>
            </div>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#a1a1aa", fontSize: 11 }}
                  axisLine={{ stroke: "#27272a" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatEurCompact(Number(v))}
                  tick={{ fill: "#a1a1aa", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181b",
                    borderColor: "#3f3f46",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: any, name: any) => [formatEur(Number(v)), name]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Meta" fill="#3f3f46" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Realizado" fill="#f9e100" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Action & Filters Bar */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              Metas a Alcançar por Loja — {formatMonthLabel(monthKey)}
            </h2>
            <p className="text-xs text-zinc-400">
              Edite os objetivos de cada unidade e acompanhe o progresso em tempo real
              {goals?.updatedAt && (
                <span className="text-zinc-500">
                  {" "}
                  · Última gravação: {new Date(goals.updatedAt).toLocaleString("pt-PT")}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasPrevMonthSaved && (
              <button
                onClick={handleCopyPreviousMonth}
                className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Copy size={13} /> Copiar mês anterior
              </button>
            )}
            <button
              onClick={handleSuggestTargets}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-amber-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Sugere +10% sobre o período anterior (ou atual) como meta de vendas"
            >
              <Sparkles size={13} /> Sugerir +10%
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#f9e100] hover:bg-yellow-300 text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {savedFeedback ? <Check size={14} /> : <Save size={14} />}
              {savedFeedback
                ? "Metas Guardadas"
                : saving
                ? "A guardar…"
                : dirty
                ? "Guardar Metas *"
                : "Guardar Metas"}
            </button>
          </div>
        </div>

        {saveError && (
          <div className="mx-5 mt-4 px-3.5 py-2.5 rounded-lg bg-red-950/40 border border-red-900/60 text-xs text-red-200">
            {saveError}
          </div>
        )}

        {/* Filter & Export Strip */}
        <div className="px-5 py-3 border-b border-zinc-800/70 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/30">
          <div className="inline-flex bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-semibold overflow-x-auto">
            {[
              { id: "todas" as const, label: `Todas (${enrichedRows.length})` },
              { id: "atingida" as const, label: `Na meta (${summary.countAtingida})` },
              { id: "proxima" as const, label: `Próximas (${summary.countProxima})` },
              { id: "abaixo" as const, label: `Abaixo (${summary.countAbaixo})` },
              { id: "sem_meta" as const, label: `Sem meta (${summary.countSemMeta})` },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === f.id
                    ? "bg-[#f9e100] text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar loja…"
                className="bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 w-44"
              />
            </div>
            <button
              onClick={() => {
                const exp = buildExport();
                exportCsv(`metas_lojas_${monthKey}`, exp.headers, exp.rows);
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet size={13} /> CSV
            </button>
            <button
              onClick={() => {
                const exp = buildExport();
                exportTablePdf({
                  title: `Metas por Loja — ${formatMonthLabel(monthKey)}`,
                  subtitle: `${formatDatePt(overview.period.startDate)} a ${formatDatePt(overview.period.endDate)}`,
                  headers: exp.headers,
                  rows: exp.rows,
                  filename: `metas_lojas_${monthKey}`,
                  numericColumns: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                });
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download size={13} /> PDF
            </button>
          </div>
        </div>

        {/* Store Goals Editable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                <th className="text-left px-5 py-3 font-semibold">Loja</th>
                <th className="text-right px-3 py-3 font-semibold">Meta Vendas (€)</th>
                <th className="text-left px-3 py-3 font-semibold min-w-[180px]">
                  Realizado & Progresso
                </th>
                <th className="text-right px-3 py-3 font-semibold">Meta FC %</th>
                <th className="text-right px-3 py-3 font-semibold">FC Atual</th>
                <th className="text-right px-3 py-3 font-semibold">Meta Result. (€)</th>
                <th className="text-right px-3 py-3 font-semibold">Result. Atual</th>
                <th className="text-right px-3 py-3 font-semibold">Atraso Máx.</th>
                <th className="text-right px-3 py-3 font-semibold">Atraso Atual</th>
                <th className="text-center px-3 py-3 font-semibold">Estado</th>
                <th className="text-left px-5 py-3 font-semibold min-w-[150px]">Observação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-5 py-10 text-center text-zinc-500">
                    Nenhuma loja encontrada para este filtro.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ store: s, goal: g, salesPct, salesGap, status, fcOk, resOk, delayOk }) => {
                  const barColor =
                    status === "atingida"
                      ? "bg-emerald-400"
                      : status === "proxima"
                      ? "bg-amber-400"
                      : status === "abaixo"
                      ? "bg-red-400"
                      : "bg-zinc-600";

                  const statusLabel =
                    status === "atingida"
                      ? "Atingida"
                      : status === "proxima"
                      ? "Próxima"
                      : status === "abaixo"
                      ? "Abaixo"
                      : "Sem meta";

                  const statusTextColor =
                    status === "atingida"
                      ? "text-emerald-400"
                      : status === "proxima"
                      ? "text-amber-400"
                      : status === "abaixo"
                      ? "text-red-400"
                      : "text-zinc-500";

                  return (
                    <tr key={s.id} className="hover:bg-zinc-800/30 align-middle">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="font-semibold text-white">{s.name}</div>
                        {s.managerName && (
                          <div className="text-[10px] text-zinc-500">{s.managerName}</div>
                        )}
                      </td>

                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={g.metaVendas || ""}
                          onChange={(e) =>
                            updateField(
                              s.id,
                              "metaVendas",
                              e.target.value === "" ? 0 : Number(e.target.value)
                            )
                          }
                          placeholder="0"
                          className="w-28 bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-right text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white whitespace-nowrap">
                            {formatEur(s.vendasFechos)}
                          </span>
                          {salesPct !== null && (
                            <span className={`font-bold whitespace-nowrap ${statusTextColor}`}>
                              {salesPct.toFixed(0)}%
                            </span>
                          )}
                        </div>
                        {salesPct !== null ? (
                          <>
                            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden mt-1">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{
                                  width: `${Math.min(100, Math.max(0, salesPct))}%`,
                                }}
                              />
                            </div>
                            <div className="text-[10px] text-zinc-500 mt-0.5 whitespace-nowrap">
                              {salesGap !== null && salesGap >= 0
                                ? `+${formatEurCompact(salesGap)} acima da meta`
                                : `Falta ${formatEurCompact(Math.abs(salesGap || 0))}`}
                            </div>
                          </>
                        ) : (
                          <div className="text-[10px] text-zinc-500 mt-0.5">
                            Defina meta de vendas
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={g.metaFoodCostPct || ""}
                          onChange={(e) =>
                            updateField(
                              s.id,
                              "metaFoodCostPct",
                              e.target.value === "" ? 0 : Number(e.target.value)
                            )
                          }
                          className="w-20 bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-right text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </td>

                      <td
                        className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                          fcOk === null
                            ? "text-zinc-500"
                            : fcOk
                            ? "text-emerald-400"
                            : "text-red-400"
                        }`}
                      >
                        {s.vendasFechos > 0 ? `${s.foodCostPct.toFixed(1)}%` : "—"}
                      </td>

                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          step={50}
                          value={g.metaResultado || ""}
                          onChange={(e) =>
                            updateField(
                              s.id,
                              "metaResultado",
                              e.target.value === "" ? 0 : Number(e.target.value)
                            )
                          }
                          placeholder="0"
                          className="w-24 bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-right text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </td>

                      <td
                        className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                          resOk === null
                            ? s.resultadoOperacional >= 0
                              ? "text-zinc-200"
                              : "text-red-300"
                            : resOk
                            ? "text-emerald-400"
                            : "text-red-400"
                        }`}
                      >
                        {formatEur(s.resultadoOperacional)}
                      </td>

                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={g.metaMaxAtrasoDias}
                          onChange={(e) =>
                            updateField(
                              s.id,
                              "metaMaxAtrasoDias",
                              e.target.value === "" ? 0 : Number(e.target.value)
                            )
                          }
                          className="w-16 bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-right text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </td>

                      <td
                        className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                          s.maiorAtrasoDias === 0
                            ? "text-emerald-400"
                            : delayOk
                            ? "text-amber-300"
                            : "text-red-400"
                        }`}
                      >
                        {s.maiorAtrasoDias > 0 ? `${s.maiorAtrasoDias} d` : "Em dia"}
                      </td>

                      <td className={`px-3 py-2.5 text-center font-bold whitespace-nowrap ${statusTextColor}`}>
                        {statusLabel}
                      </td>

                      <td className="px-5 py-2">
                        <input
                          type="text"
                          value={g.observacao || ""}
                          onChange={(e) => updateField(s.id, "observacao", e.target.value)}
                          placeholder="Ex.: Foco delivery"
                          className="w-full min-w-[140px] bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
