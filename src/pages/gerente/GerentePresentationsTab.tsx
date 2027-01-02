import React, { useEffect, useState } from "react";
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
  Plus,
  Sparkles,
  Play,
  Download,
  FileText,
  Save,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Copy,
  Check,
  LayoutGrid,
  BarChart3,
  Table2,
  ListChecks,
  FileSpreadsheet,
  Target,
  Wallet,
  Package,
  Truck,
  FilePlus2,
  Pencil,
} from "lucide-react";
import api from "../../lib/api";
import {
  ExecutivePresentation,
  ExecutiveSlide,
  GerenteCobrancasData,
  GerenteGoalsData,
  GerenteOverviewData,
  SlideBarItem,
  SlideMetricItem,
  formatDatePt,
  formatDelta,
  formatEur,
  formatEurCompact,
} from "./types";
import {
  exportPresentationPdf,
  exportPresentationPptx,
  generateExecutiveSlides,
} from "./exportUtils";

interface Props {
  overview: GerenteOverviewData;
  cobrancas: GerenteCobrancasData | null;
  goals?: GerenteGoalsData | null;
}

interface SlideTemplate {
  id: string;
  name: string;
  description: string;
  category: "dados" | "estrutura" | "custom";
  icon: React.ComponentType<{ size?: number; className?: string }>;
  build: () => ExecutiveSlide;
}

const SLIDE_TYPE_LABELS: Record<ExecutiveSlide["type"], string> = {
  cover: "Capa",
  kpis: "KPIs",
  chart: "Gráfico",
  ranking: "Ranking",
  cobrancas: "Resumo + Tabela",
  table: "Tabela",
  insights: "Tópicos",
  closing: "Encerramento",
};

function SlidePreview({
  slide,
  index,
  total,
  periodLabel,
  fullscreen = false,
  onUpdateSlide,
  onUpdateMetric,
  onUpdateBullet,
  onUpdateHeader,
  onUpdateCell,
}: {
  slide: ExecutiveSlide;
  index: number;
  total: number;
  periodLabel: string;
  fullscreen?: boolean;
  onUpdateSlide?: (patch: Partial<ExecutiveSlide>) => void;
  onUpdateMetric?: (idx: number, patch: Partial<SlideMetricItem>) => void;
  onUpdateBullet?: (idx: number, val: string) => void;
  onUpdateHeader?: (colIdx: number, val: string) => void;
  onUpdateCell?: (rowIdx: number, colIdx: number, val: string) => void;
}) {
  const editable = !fullscreen && Boolean(onUpdateSlide);

  return (
    <div
      className={`w-full aspect-[16/9] bg-[#09090B] border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between relative ${
        fullscreen ? "max-h-[82vh] max-w-[146vh] border-zinc-700" : ""
      }`}
    >
      <div
        className={`h-1.5 w-full shrink-0 ${
          slide.type === "cover" || slide.type === "closing"
            ? "bg-[#f9e100]"
            : "bg-[#e31e24]"
        }`}
      />

      {slide.type === "cover" ? (
        <div className="flex-1 flex flex-col justify-center px-[7%] py-[6%]">
          {editable ? (
            <>
              <input
                type="text"
                value={slide.badge || ""}
                onChange={(e) => onUpdateSlide?.({ badge: e.target.value })}
                placeholder="GRUPO LOST WIND"
                className="bg-transparent text-[11px] sm:text-xs font-bold tracking-[0.22em] text-[#f9e100] uppercase mb-3 border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-1 -mx-1 focus:outline-none"
              />
              <textarea
                rows={2}
                value={slide.title}
                onChange={(e) => onUpdateSlide?.({ title: e.target.value })}
                placeholder="Título da apresentação"
                className="bg-transparent text-2xl sm:text-4xl lg:text-5xl font-display font-bold text-white leading-tight max-w-4xl resize-none border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-1 -mx-1 focus:outline-none"
              />
              <textarea
                rows={2}
                value={slide.subtitle || ""}
                onChange={(e) => onUpdateSlide?.({ subtitle: e.target.value })}
                placeholder="Subtítulo opcional..."
                className="bg-transparent text-xs sm:text-base text-zinc-400 mt-3 max-w-2xl leading-relaxed resize-none border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-1 -mx-1 focus:outline-none"
              />
            </>
          ) : (
            <>
              <div className="text-[11px] sm:text-xs font-bold tracking-[0.22em] text-[#f9e100] uppercase mb-3">
                {slide.badge || "GRUPO LOST WIND"}
              </div>
              <h2 className="text-2xl sm:text-4xl lg:text-5xl font-display font-bold text-white leading-tight max-w-4xl">
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className="text-xs sm:text-base text-zinc-400 mt-4 max-w-2xl leading-relaxed">
                  {slide.subtitle}
                </p>
              )}
            </>
          )}
          <div className="mt-8 text-[11px] sm:text-xs text-zinc-500">
            {periodLabel} · Gerência Geral
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col px-[5%] py-[3.2%] min-h-0 overflow-hidden">
          <div className="shrink-0 mb-2.5">
            {editable ? (
              <div className="flex flex-col gap-0.5">
                <input
                  type="text"
                  value={slide.badge || ""}
                  onChange={(e) => onUpdateSlide?.({ badge: e.target.value })}
                  placeholder="ETIQUETA"
                  className="bg-transparent text-[10px] font-bold tracking-[0.18em] text-[#f9e100] uppercase border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-1 -mx-1 focus:outline-none w-full max-w-sm"
                />
                <input
                  type="text"
                  value={slide.title}
                  onChange={(e) => onUpdateSlide?.({ title: e.target.value })}
                  placeholder="Título do slide"
                  className="bg-transparent text-lg sm:text-2xl font-display font-bold text-white leading-snug border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-1 -mx-1 focus:outline-none w-full"
                />
                <input
                  type="text"
                  value={slide.subtitle || ""}
                  onChange={(e) => onUpdateSlide?.({ subtitle: e.target.value })}
                  placeholder="Clique para adicionar subtítulo..."
                  className="bg-transparent text-[11px] sm:text-xs text-zinc-400 border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-1 -mx-1 focus:outline-none w-full"
                />
              </div>
            ) : (
              <>
                {slide.badge && (
                  <div className="text-[10px] font-bold tracking-[0.18em] text-[#f9e100] uppercase">
                    {slide.badge}
                  </div>
                )}
                <h2 className="text-lg sm:text-2xl font-display font-bold text-white leading-snug mt-0.5 truncate">
                  {slide.title}
                </h2>
                {slide.subtitle && (
                  <p className="text-[11px] sm:text-xs text-zinc-400 truncate mt-0.5">
                    {slide.subtitle}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col justify-center">
            {slide.type === "kpis" && slide.metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {slide.metrics.slice(0, 6).map((m, i) => (
                  <div
                    key={i}
                    className="bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 sm:p-3.5"
                  >
                    {editable && onUpdateMetric ? (
                      <>
                        <input
                          type="text"
                          value={m.label}
                          onChange={(e) => onUpdateMetric(i, { label: e.target.value })}
                          className="w-full bg-transparent text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400 font-semibold border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-0.5 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={m.value}
                          onChange={(e) => onUpdateMetric(i, { value: e.target.value })}
                          className="w-full bg-transparent text-base sm:text-xl lg:text-2xl font-display font-bold text-white tabular-nums mt-0.5 border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-0.5 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={m.delta || ""}
                          onChange={(e) => onUpdateMetric(i, { delta: e.target.value })}
                          placeholder="Detalhe..."
                          className={`w-full bg-transparent text-[10px] sm:text-xs font-semibold tabular-nums mt-0.5 border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded px-0.5 focus:outline-none ${
                            m.tone === "positive"
                              ? "text-emerald-400"
                              : m.tone === "danger"
                              ? "text-red-400"
                              : m.tone === "warning"
                              ? "text-amber-400"
                              : "text-zinc-400"
                          }`}
                        />
                      </>
                    ) : (
                      <>
                        <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400 font-semibold truncate">
                          {m.label}
                        </div>
                        <div className="text-base sm:text-xl lg:text-2xl font-display font-bold text-white tabular-nums mt-1 truncate">
                          {m.value}
                        </div>
                        {m.delta && (
                          <div
                            className={`text-[10px] sm:text-xs font-semibold tabular-nums mt-1 truncate ${
                              m.tone === "positive"
                                ? "text-emerald-400"
                                : m.tone === "danger"
                                ? "text-red-400"
                                : m.tone === "warning"
                                ? "text-amber-400"
                                : "text-zinc-400"
                            }`}
                          >
                            {m.delta}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            {slide.type === "chart" && slide.chartData && (
              <div className="w-full h-full min-h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={slide.chartData}
                    layout={slide.chartKind === "horizontal" ? "vertical" : "horizontal"}
                    margin={{ top: 6, right: 16, left: 6, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    {slide.chartKind === "horizontal" ? (
                      <>
                        <XAxis
                          type="number"
                          tickFormatter={(v) => formatEurCompact(Number(v))}
                          tick={{ fill: "#a1a1aa", fontSize: 10 }}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={120}
                          tick={{ fill: "#e4e4e7", fontSize: 10 }}
                        />
                      </>
                    ) : (
                      <>
                        <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 10 }} />
                        <YAxis
                          tickFormatter={(v) => formatEurCompact(Number(v))}
                          tick={{ fill: "#a1a1aa", fontSize: 10 }}
                          width={56}
                        />
                      </>
                    )}
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#18181b",
                        borderColor: "#3f3f46",
                        fontSize: 11,
                      }}
                    />
                    {slide.chartKind === "comparison" && <Legend wrapperStyle={{ fontSize: 10 }} />}
                    <Bar
                      dataKey="value"
                      name={slide.primaryLabel || "Valor"}
                      fill="#f9e100"
                      radius={[3, 3, 0, 0]}
                    />
                    {slide.chartKind === "comparison" && (
                      <Bar
                        dataKey="secondaryValue"
                        name={slide.secondaryLabel || "Comparativo"}
                        fill="#e31e24"
                        radius={[3, 3, 0, 0]}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {slide.type === "cobrancas" && (
              <div className="space-y-2.5 overflow-hidden">
                {slide.metrics && slide.metrics.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {slide.metrics.slice(0, 4).map((m, i) => (
                      <div
                        key={i}
                        className="bg-zinc-900 border border-zinc-800 rounded-md px-2.5 py-1.5"
                      >
                        <div className="text-[9px] text-zinc-400 truncate">
                          {m.label} {m.delta ? `(${m.delta})` : ""}
                        </div>
                        {editable && onUpdateMetric ? (
                          <input
                            type="text"
                            value={m.value}
                            onChange={(e) => onUpdateMetric(i, { value: e.target.value })}
                            className={`w-full bg-transparent text-xs sm:text-sm font-bold tabular-nums mt-0.5 border border-transparent hover:border-zinc-700 focus:border-amber-400 rounded focus:outline-none ${
                              m.tone === "danger"
                                ? "text-red-400"
                                : m.tone === "warning"
                                ? "text-amber-400"
                                : m.tone === "positive"
                                ? "text-emerald-400"
                                : "text-white"
                            }`}
                          />
                        ) : (
                          <div
                            className={`text-xs sm:text-sm font-bold tabular-nums mt-0.5 truncate ${
                              m.tone === "danger"
                                ? "text-red-400"
                                : m.tone === "warning"
                                ? "text-amber-400"
                                : m.tone === "positive"
                                ? "text-emerald-400"
                                : "text-white"
                            }`}
                          >
                            {m.value}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {slide.tableHeaders && slide.tableRows && (
                  <div className="overflow-auto max-h-[220px] border border-zinc-800 rounded-lg">
                    <table className="w-full text-[10px] sm:text-xs tabular-nums">
                      <thead>
                        <tr className="bg-[#f9e100] text-zinc-950 font-bold">
                          {slide.tableHeaders.map((h, i) => (
                            <th key={i} className="px-2 py-1 text-left whitespace-nowrap">
                              {editable && onUpdateHeader ? (
                                <input
                                  type="text"
                                  value={h}
                                  onChange={(e) => onUpdateHeader(i, e.target.value)}
                                  className="w-full min-w-[56px] bg-transparent font-bold text-zinc-950 focus:outline-none focus:bg-yellow-200/60 rounded px-0.5"
                                />
                              ) : (
                                h
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {slide.tableRows.slice(0, 8).map((r, ri) => (
                          <tr
                            key={ri}
                            className={ri % 2 === 0 ? "bg-zinc-900/70" : "bg-zinc-950/60"}
                          >
                            {r.cells.map((c, ci) => (
                              <td key={ci} className="px-2 py-1 text-zinc-200 whitespace-nowrap">
                                {editable && onUpdateCell ? (
                                  <input
                                    type="text"
                                    value={c}
                                    onChange={(e) => onUpdateCell(ri, ci, e.target.value)}
                                    className="w-full min-w-[56px] bg-transparent text-zinc-200 focus:outline-none focus:bg-zinc-800 rounded px-0.5"
                                  />
                                ) : (
                                  c
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {(slide.type === "ranking" || slide.type === "table") &&
              slide.tableHeaders &&
              slide.tableRows && (
                <div className="overflow-auto border border-zinc-800 rounded-lg max-h-full">
                  <table className="w-full text-[10px] sm:text-xs tabular-nums">
                    <thead>
                      <tr className="bg-[#f9e100] text-zinc-950 font-bold">
                        {slide.tableHeaders.map((h, i) => (
                          <th key={i} className="px-2 py-1.5 text-left whitespace-nowrap">
                            {editable && onUpdateHeader ? (
                              <input
                                type="text"
                                value={h}
                                onChange={(e) => onUpdateHeader(i, e.target.value)}
                                className="w-full min-w-[56px] bg-transparent font-bold text-zinc-950 focus:outline-none focus:bg-yellow-200/60 rounded px-0.5"
                              />
                            ) : (
                              h
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {slide.tableRows.slice(0, 10).map((r, ri) => (
                        <tr
                          key={ri}
                          className={ri % 2 === 0 ? "bg-zinc-900/70" : "bg-zinc-950/60"}
                        >
                          {r.cells.map((c, ci) => (
                            <td key={ci} className="px-2 py-1 text-zinc-200 whitespace-nowrap">
                              {editable && onUpdateCell ? (
                                <input
                                  type="text"
                                  value={c}
                                  onChange={(e) => onUpdateCell(ri, ci, e.target.value)}
                                  className="w-full min-w-[56px] bg-transparent text-zinc-200 focus:outline-none focus:bg-zinc-800 rounded px-0.5"
                                />
                              ) : (
                                c
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {(slide.type === "insights" || slide.type === "closing") && slide.bullets && (
              <div className="space-y-1.5 overflow-auto">
                {slide.bullets.slice(0, 7).map((b, bi) => (
                  <div
                    key={bi}
                    className="bg-zinc-900/80 border border-zinc-800 rounded-lg px-3 py-2 text-[11px] sm:text-xs text-zinc-200 leading-relaxed"
                  >
                    {editable && onUpdateBullet ? (
                      <input
                        type="text"
                        value={b}
                        onChange={(e) => onUpdateBullet(bi, e.target.value)}
                        className="w-full bg-transparent text-zinc-200 focus:outline-none focus:text-white"
                      />
                    ) : (
                      b
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="px-[5%] py-1.5 border-t border-zinc-900 flex items-center justify-between text-[10px] text-zinc-500 shrink-0">
        <span>
          Grupo Lost Wind · {periodLabel}
          {editable ? " · Clique em qualquer texto para editar" : ""}
        </span>
        <span className="tabular-nums">
          {index + 1} / {total}
        </span>
      </div>
    </div>
  );
}

export default function GerentePresentationsTab({ overview, cobrancas, goals }: Props) {
  const [savedList, setSavedList] = useState<ExecutivePresentation[]>([]);
  const [active, setActive] = useState<ExecutivePresentation>(() =>
    generateExecutiveSlides(overview, cobrancas)
  );
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editorSection, setEditorSection] = useState<"conteudo" | "texto" | "notas">("conteudo");

  const loadList = async () => {
    setLoadingList(true);
    try {
      const res = await api.get<ExecutivePresentation[]>("/gerente/apresentacoes");
      setSavedList(Array.isArray(res.data) ? res.data : []);
    } catch {
      setSavedList([]);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPresenting(false);
      if (e.key === "ArrowRight" || e.key === " ") {
        setSelectedSlideIdx((i) => Math.min(active.slides.length - 1, i + 1));
      }
      if (e.key === "ArrowLeft") {
        setSelectedSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, active.slides.length]);

  const currentSlide = active.slides[selectedSlideIdx] || active.slides[0];
  const periodLabel = `${formatDatePt(overview.period.startDate)} a ${formatDatePt(overview.period.endDate)}`;
  const monthKey = String(overview.period.startDate || "").slice(0, 7);
  const commercialStores = overview.stores.filter((s) => !s.isInternal);

  const templates: SlideTemplate[] = [
    {
      id: "tpl-kpis",
      name: "Painel de KPIs",
      description: "Até 6 cartões de números já preenchidos e editáveis.",
      category: "dados",
      icon: LayoutGrid,
      build: () => ({
        id: `sl-kpis-${Date.now()}`,
        type: "kpis",
        badge: "INDICADORES-CHAVE",
        title: "Resumo de Indicadores",
        subtitle: `Período: ${periodLabel}`,
        metrics: [
          {
            label: "Vendas (Fechos)",
            value: formatEur(overview.kpis.vendasFechos),
            delta: formatDelta(overview.kpis.vendasDeltaPct),
            tone: (overview.kpis.vendasDeltaPct ?? 0) >= 0 ? "positive" : "warning",
          },
          {
            label: "Compras Armazém",
            value: formatEur(overview.kpis.comprasArmazem),
            delta: formatDelta(overview.kpis.comprasDeltaPct),
            tone: "neutral",
          },
          {
            label: "Food Cost Global",
            value: `${overview.kpis.foodCostPct.toFixed(1)}%`,
            delta: formatDelta(overview.kpis.foodCostDeltaPp, " p.p."),
            tone: overview.kpis.foodCostPct > 40 ? "danger" : "positive",
          },
          {
            label: "Desp. Financeiras",
            value: formatEur(overview.kpis.despesasFinanceiro),
            delta: formatDelta(overview.kpis.despesasDeltaPct),
            tone: "neutral",
          },
          {
            label: "A Receber (Lojas)",
            value: formatEur(overview.kpis.totalReceberAberto),
            delta: `${formatEur(overview.kpis.totalReceberVencido)} vencido`,
            tone: overview.kpis.totalReceberAberto > 0 ? "warning" : "positive",
          },
          {
            label: "A Pagar (Vencido)",
            value: formatEur(overview.kpis.totalPagarVencido),
            delta: `Aberto: ${formatEur(overview.kpis.totalPagarAberto)}`,
            tone: overview.kpis.totalPagarVencido > 0 ? "danger" : "positive",
          },
        ],
        notes: "",
      }),
    },
    {
      id: "tpl-chart",
      name: "Gráfico Comparativo",
      description: "Barras verticais, horizontais ou comparativo de 2 séries.",
      category: "dados",
      icon: BarChart3,
      build: () => ({
        id: `sl-chart-${Date.now()}`,
        type: "chart",
        badge: "ANÁLISE VISUAL",
        title: "Vendas vs. Compras por Mês",
        subtitle: "Evolução mensal consolidada",
        chartKind: "comparison",
        primaryLabel: "Vendas",
        secondaryLabel: "Compras",
        chartData: overview.monthlySeries.map((m) => ({
          label: m.label,
          value: m.vendas,
          secondaryValue: m.comprasArmazem,
        })),
        notes: "",
      }),
    },
    {
      id: "tpl-ranking",
      name: "Ranking de Lojas",
      description: "Tabela pronta com vendas, variação, compras e Food Cost.",
      category: "dados",
      icon: Table2,
      build: () => ({
        id: `sl-rank-${Date.now()}`,
        type: "ranking",
        badge: "RANKING DE LOJAS",
        title: "Performance por Unidade",
        subtitle: `Ordenado por vendas · ${periodLabel}`,
        tableHeaders: ["#", "Loja", "Vendas", "Var.", "Compras", "Food Cost", "Aberto"],
        tableRows: commercialStores.slice(0, 10).map((s, idx) => ({
          cells: [
            String(idx + 1),
            s.name,
            formatEur(s.vendasFechos),
            formatDelta(s.vendasDeltaPct),
            formatEur(s.comprasArmazem),
            `${s.foodCostPct.toFixed(1)}%`,
            formatEur(s.receberAberto),
          ],
        })),
        notes: "",
      }),
    },
    {
      id: "tpl-metas",
      name: "Metas por Loja",
      description: "Importa automaticamente as metas definidas na aba Metas.",
      category: "dados",
      icon: Target,
      build: () => {
        const monthMap = goals?.metasPorMes?.[monthKey] || goals?.metasPorLoja || {};
        const rows = commercialStores.slice(0, 10).map((s) => {
          const g = monthMap[s.id];
          const metaV = g?.metaVendas || 0;
          const pct = metaV > 0 ? `${((s.vendasFechos / metaV) * 100).toFixed(0)}%` : "—";
          return {
            cells: [
              s.name,
              metaV > 0 ? formatEur(metaV) : "Por definir",
              formatEur(s.vendasFechos),
              pct,
              `${s.foodCostPct.toFixed(1)}% / ${g?.metaFoodCostPct ?? 35}%`,
            ],
          };
        });
        return {
          id: `sl-metas-${Date.now()}`,
          type: "table",
          badge: "METAS POR LOJA",
          title: `Acompanhamento de Metas (${monthKey})`,
          subtitle: `Realizado vs. objetivo · ${periodLabel}`,
          tableHeaders: ["Loja", "Meta Vendas", "Realizado", "% Ating.", "Food Cost / Meta"],
          tableRows: rows,
          notes: "",
        };
      },
    },
    {
      id: "tpl-cobrancas",
      name: "Mapa de Cobranças",
      description: "Aging da dívida e resumo das lojas com saldo aberto.",
      category: "dados",
      icon: Wallet,
      build: () => ({
        id: `sl-cob-${Date.now()}`,
        type: "cobrancas",
        badge: "COBRANÇAS",
        title: "Contas a Receber das Lojas",
        subtitle: cobrancas
          ? `Total aberto: ${formatEur(cobrancas.summary.totalGeralAberto)}`
          : `Total aberto: ${formatEur(overview.kpis.totalReceberAberto)}`,
        metrics: cobrancas
          ? [
              { label: "0–7 dias", value: formatEur(cobrancas.aging.atual_0_7.valor), delta: `${cobrancas.aging.atual_0_7.count} ped.`, tone: "neutral" },
              { label: "8–15 dias", value: formatEur(cobrancas.aging.atraso_8_15.valor), delta: `${cobrancas.aging.atraso_8_15.count} ped.`, tone: "warning" },
              { label: "16–30 dias", value: formatEur(cobrancas.aging.atraso_16_30.valor), delta: `${cobrancas.aging.atraso_16_30.count} ped.`, tone: "warning" },
              { label: "> 30 dias", value: formatEur(cobrancas.aging.critico_30_mais.valor), delta: `${cobrancas.aging.critico_30_mais.count} ped.`, tone: "danger" },
            ]
          : [
              { label: "Aberto", value: formatEur(overview.kpis.totalReceberAberto), delta: "Total", tone: "warning" },
              { label: "Vencido", value: formatEur(overview.kpis.totalReceberVencido), delta: "Atraso", tone: "danger" },
            ],
        tableHeaders: ["Loja", "Pedidos", "Atraso Máx.", "Total c/ IVA", "Prioridade"],
        tableRows: cobrancas
          ? cobrancas.resumoPorLoja.slice(0, 8).map((r) => ({
              cells: [r.lojaNome, String(r.numPedidos), `${r.maiorAtrasoDias} d`, formatEur(r.totalComIva), r.urgencia.toUpperCase()],
            }))
          : commercialStores
              .filter((s) => s.receberAberto > 0)
              .slice(0, 8)
              .map((s) => ({
                cells: [s.name, String(s.numPedidosAbertos), `${s.maiorAtrasoDias} d`, formatEur(s.receberAberto), s.maiorAtrasoDias > 30 ? "CRÍTICA" : "NORMAL"],
              })),
        notes: "",
      }),
    },
    {
      id: "tpl-produtos",
      name: "Top Produtos",
      description: "Produtos com maior receita e margem no período.",
      category: "dados",
      icon: Package,
      build: () => ({
        id: `sl-prod-${Date.now()}`,
        type: "table",
        badge: "TOP PRODUTOS",
        title: "Produtos de Maior Faturação",
        subtitle: periodLabel,
        tableHeaders: ["#", "Produto", "Categoria", "Qtd", "Receita Líq.", "Margem"],
        tableRows: overview.rankings.produtos.slice(0, 10).map((p, idx) => ({
          cells: [
            String(idx + 1),
            p.nome,
            p.categoria,
            `${p.quantidade.toFixed(1)} ${p.unidade}`,
            formatEur(p.receitaLiquida),
            `${p.margemPct.toFixed(1)}%`,
          ],
        })),
        notes: "",
      }),
    },
    {
      id: "tpl-fornecedores",
      name: "Top Fornecedores",
      description: "Gráfico horizontal com os 8 maiores fornecedores.",
      category: "dados",
      icon: Truck,
      build: () => ({
        id: `sl-forn-${Date.now()}`,
        type: "chart",
        badge: "FORNECEDORES",
        title: "Top 8 Fornecedores por Volume",
        subtitle: "Armazém + Financeiro",
        chartKind: "horizontal",
        primaryLabel: "Total Faturado",
        chartData: overview.rankings.fornecedores.slice(0, 8).map((f) => ({
          label: f.nome.length > 22 ? `${f.nome.slice(0, 21)}…` : f.nome,
          value: f.total,
        })),
        notes: "",
      }),
    },
    {
      id: "tpl-cover",
      name: "Capa / Separador",
      description: "Slide de abertura ou mudança de tema da reunião.",
      category: "estrutura",
      icon: LayoutGrid,
      build: () => ({
        id: `sl-cover-${Date.now()}`,
        type: "cover",
        badge: "GRUPO LOST WIND",
        title: "Título da Secção",
        subtitle: `Apresentação Executiva · ${periodLabel}`,
        notes: "",
      }),
    },
    {
      id: "tpl-custom-table",
      name: "Tabela Livre",
      description: "Edite colunas e células livremente como numa folha de cálculo.",
      category: "custom",
      icon: FileSpreadsheet,
      build: () => ({
        id: `sl-tbl-${Date.now()}`,
        type: "table",
        badge: "TABELA",
        title: "Título da Tabela",
        subtitle: "Clique nas células para editar diretamente",
        tableHeaders: ["Item", "Meta", "Realizado", "Nota"],
        tableRows: [
          { cells: ["Exemplo 1", "0 €", "0 €", "—"] },
          { cells: ["Exemplo 2", "0 €", "0 €", "—"] },
          { cells: ["Exemplo 3", "0 €", "0 €", "—"] },
        ],
        notes: "",
      }),
    },
    {
      id: "tpl-bullets",
      name: "Tópicos / Decisões",
      description: "Lista simples de conclusões, prioridades ou próximos passos.",
      category: "custom",
      icon: ListChecks,
      build: () => ({
        id: `sl-bul-${Date.now()}`,
        type: "insights",
        badge: "CONCLUSÕES",
        title: "Tópicos & Decisões",
        subtitle: "Resumo para discussão em reunião",
        bullets: [
          "Escreva aqui o primeiro ponto principal.",
          "Adicione metas, prazos ou responsáveis.",
          "Clique diretamente no texto do slide para editar.",
        ],
        notes: "",
      }),
    },
  ];

  const markDirty = () => {
    setDirty(true);
    setSavedFeedback(false);
  };

  const handleGenerate = () => {
    setActive(generateExecutiveSlides(overview, cobrancas));
    setSelectedSlideIdx(0);
    setDirty(true);
    setSavedFeedback(false);
  };

  const handleBlankDeck = () => {
    const coverTpl = templates.find((t) => t.id === "tpl-cover")!;
    setActive({
      id: "",
      title: `Nova Apresentação (${periodLabel})`,
      subtitle: "Grupo Lost Wind",
      periodLabel,
      startDate: overview.period.startDate,
      endDate: overview.period.endDate,
      author: "Gerente Geral",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      slides: [
        {
          ...coverTpl.build(),
          title: "Nova Apresentação Executiva",
        },
      ],
    });
    setSelectedSlideIdx(0);
    setDirty(true);
    setSavedFeedback(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (active.id) {
        const res = await api.put<ExecutivePresentation>(
          `/gerente/apresentacoes/${active.id}`,
          active
        );
        setActive(res.data);
      } else {
        const res = await api.post<ExecutivePresentation>("/gerente/apresentacoes", active);
        setActive(res.data);
      }
      setDirty(false);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
      await loadList();
    } catch (err) {
      console.error("Erro ao guardar apresentação:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePresentation = async (id: string) => {
    try {
      await api.delete(`/gerente/apresentacoes/${id}`);
      if (active.id === id) {
        setActive(generateExecutiveSlides(overview, cobrancas));
        setSelectedSlideIdx(0);
        setDirty(false);
      }
      await loadList();
    } catch (err) {
      console.error("Erro ao remover apresentação:", err);
    }
  };

  const updateSlide = (patch: Partial<ExecutiveSlide>) => {
    setActive((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) =>
        idx === selectedSlideIdx ? { ...s, ...patch } : s
      ),
    }));
    markDirty();
  };

  const changeSlideType = (nextType: ExecutiveSlide["type"]) => {
    const cur = currentSlide;
    const patch: Partial<ExecutiveSlide> = { type: nextType };
    if ((nextType === "kpis" || nextType === "cobrancas") && (!cur.metrics || cur.metrics.length === 0)) {
      patch.metrics = [
        { label: "Indicador 1", value: "0 €", delta: "", tone: "neutral" },
        { label: "Indicador 2", value: "0 €", delta: "", tone: "neutral" },
      ];
    }
    if (nextType === "chart" && (!cur.chartData || cur.chartData.length === 0)) {
      patch.chartKind = "bar";
      patch.primaryLabel = "Valor";
      patch.chartData = [
        { label: "Item A", value: 1000, secondaryValue: 0 },
        { label: "Item B", value: 2000, secondaryValue: 0 },
      ];
    }
    if (
      (nextType === "table" || nextType === "ranking" || nextType === "cobrancas") &&
      (!cur.tableHeaders || cur.tableHeaders.length === 0)
    ) {
      patch.tableHeaders = ["Coluna 1", "Coluna 2", "Coluna 3"];
      patch.tableRows = [
        { cells: ["Item 1", "0 €", "—"] },
        { cells: ["Item 2", "0 €", "—"] },
      ];
    }
    if ((nextType === "insights" || nextType === "closing") && (!cur.bullets || cur.bullets.length === 0)) {
      patch.bullets = ["Primeiro ponto executivo."];
    }
    updateSlide(patch);
    setEditorSection(nextType === "cover" ? "texto" : "conteudo");
  };

  const insertSlideFromTemplate = (tpl: SlideTemplate) => {
    const newSlide = tpl.build();
    const insertAt = selectedSlideIdx + 1;
    setActive((prev) => {
      const next = [...prev.slides];
      next.splice(insertAt, 0, newSlide);
      return { ...prev, slides: next };
    });
    setSelectedSlideIdx(insertAt);
    setTemplateModalOpen(false);
    setEditorSection(newSlide.type === "cover" ? "texto" : "conteudo");
    markDirty();
  };

  const duplicateSlide = (idx: number) => {
    const src = active.slides[idx];
    if (!src) return;
    const copy: ExecutiveSlide = {
      ...JSON.parse(JSON.stringify(src)),
      id: `sl-copy-${Date.now()}`,
    };
    const next = [...active.slides];
    next.splice(idx + 1, 0, copy);
    setActive((prev) => ({ ...prev, slides: next }));
    setSelectedSlideIdx(idx + 1);
    markDirty();
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= active.slides.length) return;
    const next = [...active.slides];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    setActive((prev) => ({ ...prev, slides: next }));
    setSelectedSlideIdx(target);
    markDirty();
  };

  const removeSlide = (idx: number) => {
    if (active.slides.length <= 1) return;
    const next = active.slides.filter((_, i) => i !== idx);
    setActive((prev) => ({ ...prev, slides: next }));
    setSelectedSlideIdx(Math.min(idx, next.length - 1));
    markDirty();
  };

  // Metric helpers
  const updateMetric = (idx: number, patch: Partial<SlideMetricItem>) => {
    const list = [...(currentSlide.metrics || [])];
    list[idx] = { ...list[idx], ...patch };
    updateSlide({ metrics: list });
  };
  const addMetric = () => {
    updateSlide({
      metrics: [
        ...(currentSlide.metrics || []),
        { label: "Novo Indicador", value: "0 €", delta: "", tone: "neutral" },
      ],
    });
  };
  const removeMetric = (idx: number) => {
    updateSlide({ metrics: (currentSlide.metrics || []).filter((_, i) => i !== idx) });
  };

  // Chart helpers
  const updateChartItem = (idx: number, patch: Partial<SlideBarItem>) => {
    const list = [...(currentSlide.chartData || [])];
    list[idx] = { ...list[idx], ...patch };
    updateSlide({ chartData: list });
  };
  const addChartItem = () => {
    updateSlide({
      chartData: [
        ...(currentSlide.chartData || []),
        { label: "Novo", value: 0, secondaryValue: 0 },
      ],
    });
  };
  const removeChartItem = (idx: number) => {
    updateSlide({ chartData: (currentSlide.chartData || []).filter((_, i) => i !== idx) });
  };

  // Table helpers
  const updateHeader = (colIdx: number, value: string) => {
    const headers = [...(currentSlide.tableHeaders || [])];
    headers[colIdx] = value;
    updateSlide({ tableHeaders: headers });
  };
  const addColumn = () => {
    const headers = [
      ...(currentSlide.tableHeaders || []),
      `Col ${(currentSlide.tableHeaders?.length || 0) + 1}`,
    ];
    const rows = (currentSlide.tableRows || []).map((r) => ({ cells: [...r.cells, ""] }));
    updateSlide({ tableHeaders: headers, tableRows: rows });
  };
  const removeColumn = (colIdx: number) => {
    if ((currentSlide.tableHeaders?.length || 0) <= 1) return;
    const headers = (currentSlide.tableHeaders || []).filter((_, i) => i !== colIdx);
    const rows = (currentSlide.tableRows || []).map((r) => ({
      cells: r.cells.filter((_, i) => i !== colIdx),
    }));
    updateSlide({ tableHeaders: headers, tableRows: rows });
  };
  const updateCell = (rowIdx: number, colIdx: number, value: string) => {
    const rows = (currentSlide.tableRows || []).map((r, ri) =>
      ri === rowIdx
        ? { cells: r.cells.map((c, ci) => (ci === colIdx ? value : c)) }
        : r
    );
    updateSlide({ tableRows: rows });
  };
  const addRow = () => {
    const colCount = currentSlide.tableHeaders?.length || 3;
    updateSlide({
      tableRows: [...(currentSlide.tableRows || []), { cells: Array(colCount).fill("") }],
    });
  };
  const removeRow = (rowIdx: number) => {
    updateSlide({ tableRows: (currentSlide.tableRows || []).filter((_, i) => i !== rowIdx) });
  };

  // Bullet helpers
  const updateBullet = (idx: number, val: string) => {
    const list = [...(currentSlide.bullets || [])];
    list[idx] = val;
    updateSlide({ bullets: list });
  };
  const addBullet = () => {
    updateSlide({ bullets: [...(currentSlide.bullets || []), "Novo ponto..."] });
  };
  const removeBullet = (idx: number) => {
    updateSlide({ bullets: (currentSlide.bullets || []).filter((_, i) => i !== idx) });
  };
  const moveBullet = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    const list = [...(currentSlide.bullets || [])];
    if (target < 0 || target >= list.length) return;
    const tmp = list[idx];
    list[idx] = list[target];
    list[target] = tmp;
    updateSlide({ bullets: list });
  };

  const handleExportPptx = async () => {
    setExportingPptx(true);
    try {
      await exportPresentationPptx(active);
    } finally {
      setExportingPptx(false);
    }
  };

  const hasContentEditor =
    currentSlide &&
    (currentSlide.type === "kpis" ||
      currentSlide.type === "chart" ||
      currentSlide.type === "ranking" ||
      currentSlide.type === "table" ||
      currentSlide.type === "cobrancas" ||
      currentSlide.type === "insights" ||
      currentSlide.type === "closing");

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2">
            <Pencil size={13} className="text-zinc-500 shrink-0" />
            <input
              type="text"
              value={active.title}
              onChange={(e) => {
                setActive((prev) => ({ ...prev, title: e.target.value }));
                markDirty();
              }}
              className="w-full bg-transparent text-base font-display font-bold text-white border-b border-transparent hover:border-zinc-700 focus:border-amber-400 focus:outline-none pb-0.5"
              placeholder="Título da apresentação"
            />
          </div>
          <div className="text-xs text-zinc-500 mt-0.5">
            {active.slides.length} slides · {active.periodLabel}
            {active.id
              ? dirty
                ? " · Alterações por guardar"
                : " · Guardada na nuvem"
              : " · Rascunho ainda não guardado"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleBlankDeck}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            title="Começar uma apresentação do zero"
          >
            <FilePlus2 size={14} /> Em Branco
          </button>
          <button
            onClick={handleGenerate}
            className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-amber-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles size={14} /> Gerar do Período
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {savedFeedback ? <Check size={14} className="text-emerald-400" /> : <Save size={14} />}
            {savedFeedback ? "Guardado" : dirty ? "Guardar *" : "Guardar"}
          </button>
          <button
            onClick={() => setPresenting(true)}
            className="px-3.5 py-2 rounded-lg bg-[#f9e100] hover:bg-yellow-300 text-xs font-bold text-zinc-950 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Play size={14} /> Apresentar
          </button>
          <button
            onClick={handleExportPptx}
            disabled={exportingPptx}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Download size={14} /> {exportingPptx ? "A gerar…" : "PPTX"}
          </button>
          <button
            onClick={() => exportPresentationPdf(active)}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileText size={14} /> PDF 16:9
          </button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Slides List & Saved Decks */}
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Slides ({active.slides.length})
              </span>
              <button
                onClick={() => setTemplateModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-[#f9e100] hover:bg-yellow-300 text-zinc-950 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Plus size={13} /> Novo Slide
              </button>
            </div>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
              {active.slides.map((s, idx) => (
                <div
                  key={s.id}
                  onClick={() => setSelectedSlideIdx(idx)}
                  className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                    idx === selectedSlideIdx
                      ? "bg-zinc-800/90 border-amber-400/70 text-white"
                      : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold truncate">
                      {idx + 1}. {s.title}
                    </span>
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => moveSlide(idx, -1)}
                        className="p-0.5 hover:text-white disabled:opacity-30"
                        disabled={idx === 0}
                        title="Subir"
                      >
                        <ChevronUp size={12} />
                      </button>
                      <button
                        onClick={() => moveSlide(idx, 1)}
                        className="p-0.5 hover:text-white disabled:opacity-30"
                        disabled={idx === active.slides.length - 1}
                        title="Descer"
                      >
                        <ChevronDown size={12} />
                      </button>
                      <button
                        onClick={() => duplicateSlide(idx)}
                        className="p-0.5 hover:text-white"
                        title="Duplicar"
                      >
                        <Copy size={11} />
                      </button>
                      <button
                        onClick={() => removeSlide(idx)}
                        className="p-0.5 hover:text-red-400 disabled:opacity-30"
                        disabled={active.slides.length <= 1}
                        title="Remover"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 mt-1">
                    {SLIDE_TYPE_LABELS[s.type] || s.type}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setTemplateModalOpen(true)}
              className="w-full py-2 rounded-lg border border-dashed border-zinc-700 hover:border-[#f9e100] text-xs font-semibold text-zinc-300 hover:text-amber-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus size={14} /> Adicionar outro slide aqui
            </button>
          </div>

          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-3 space-y-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Apresentações Guardadas
            </div>
            {loadingList ? (
              <div className="text-xs text-zinc-500 px-1 py-3">A carregar…</div>
            ) : savedList.length === 0 ? (
              <div className="text-xs text-zinc-500 px-1 py-3">
                Clique em Guardar para arquivar a sua primeira apresentação.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                {savedList.map((pres) => (
                  <div
                    key={pres.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active.id === pres.id
                        ? "bg-zinc-800/80 border-zinc-600 text-white"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-300 hover:border-zinc-700"
                    }`}
                    onClick={() => {
                      setActive(pres);
                      setSelectedSlideIdx(0);
                      setDirty(false);
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{pres.title}</div>
                      <div className="text-[10px] text-zinc-500 truncate">
                        {pres.slides?.length || 0} slides ·{" "}
                        {new Date(pres.updatedAt).toLocaleDateString("pt-PT")}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePresentation(pres.id);
                      }}
                      className="p-1 text-zinc-500 hover:text-red-400 shrink-0"
                      title="Eliminar"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center/Right: Interactive Live 16:9 Canvas + Structured Editor */}
        <div className="xl:col-span-9 space-y-4">
          {currentSlide && (
            <>
              <SlidePreview
                slide={currentSlide}
                index={selectedSlideIdx}
                total={active.slides.length}
                periodLabel={active.periodLabel}
                onUpdateSlide={updateSlide}
                onUpdateMetric={updateMetric}
                onUpdateBullet={updateBullet}
                onUpdateHeader={updateHeader}
                onUpdateCell={updateCell}
              />

              {/* Structured Editor Panel */}
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/40">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      Slide {selectedSlideIdx + 1} · {SLIDE_TYPE_LABELS[currentSlide.type]}
                    </span>
                    <button
                      onClick={() => duplicateSlide(selectedSlideIdx)}
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                      title="Duplicar este slide"
                    >
                      <Copy size={12} /> Duplicar
                    </button>
                  </div>

                  <div className="inline-flex bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-semibold">
                    {hasContentEditor && (
                      <button
                        onClick={() => setEditorSection("conteudo")}
                        className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          editorSection === "conteudo"
                            ? "bg-[#f9e100] text-zinc-950"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        Dados & Estrutura
                      </button>
                    )}
                    <button
                      onClick={() => setEditorSection("texto")}
                      className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        editorSection === "texto" || (!hasContentEditor && editorSection === "conteudo")
                          ? "bg-[#f9e100] text-zinc-950"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Título & Modelo
                    </button>
                    <button
                      onClick={() => setEditorSection("notas")}
                      className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        editorSection === "notas"
                          ? "bg-[#f9e100] text-zinc-950"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Notas
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {(editorSection === "texto" ||
                    (!hasContentEditor && editorSection === "conteudo")) && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Modelo do Slide
                          </label>
                          <select
                            value={currentSlide.type}
                            onChange={(e) =>
                              changeSlideType(e.target.value as ExecutiveSlide["type"])
                            }
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                          >
                            {Object.entries(SLIDE_TYPE_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Etiqueta superior
                          </label>
                          <input
                            type="text"
                            value={currentSlide.badge || ""}
                            onChange={(e) => updateSlide({ badge: e.target.value })}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[11px] text-zinc-400 mb-1">Título</label>
                          <input
                            type="text"
                            value={currentSlide.title}
                            onChange={(e) => updateSlide({ title: e.target.value })}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Subtítulo</label>
                        <input
                          type="text"
                          value={currentSlide.subtitle || ""}
                          onChange={(e) => updateSlide({ subtitle: e.target.value })}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>
                  )}

                  {editorSection === "notas" && (
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">
                        Notas do apresentador (incluídas no ficheiro PPTX)
                      </label>
                      <textarea
                        rows={4}
                        value={currentSlide.notes || ""}
                        onChange={(e) => updateSlide({ notes: e.target.value })}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-400"
                        placeholder="Comentários para guiar a reunião..."
                      />
                    </div>
                  )}

                  {editorSection === "conteudo" && hasContentEditor && (
                    <div className="space-y-5">
                      {/* KPI CARDS */}
                      {(currentSlide.type === "kpis" || currentSlide.type === "cobrancas") && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                              Cartões de Indicadores ({currentSlide.metrics?.length || 0})
                            </span>
                            <button
                              onClick={addMetric}
                              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-amber-300 flex items-center gap-1"
                            >
                              <Plus size={12} /> Adicionar Cartão
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {(currentSlide.metrics || []).map((m, idx) => (
                              <div
                                key={idx}
                                className="bg-zinc-950/70 border border-zinc-800 rounded-lg p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <input
                                    type="text"
                                    value={m.label}
                                    onChange={(e) => updateMetric(idx, { label: e.target.value })}
                                    placeholder="Nome do indicador"
                                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-400"
                                  />
                                  <button
                                    onClick={() => removeMetric(idx)}
                                    className="p-1 text-zinc-500 hover:text-red-400"
                                    title="Remover"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={m.value}
                                  onChange={(e) => updateMetric(idx, { value: e.target.value })}
                                  placeholder="Valor"
                                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-amber-400"
                                />
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={m.delta || ""}
                                    onChange={(e) => updateMetric(idx, { delta: e.target.value })}
                                    placeholder="Detalhe / var."
                                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-300 focus:outline-none focus:border-amber-400"
                                  />
                                  <select
                                    value={m.tone || "neutral"}
                                    onChange={(e) =>
                                      updateMetric(idx, { tone: e.target.value as any })
                                    }
                                    className="bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-400"
                                  >
                                    <option value="neutral">Neutro</option>
                                    <option value="positive">Verde</option>
                                    <option value="warning">Âmbar</option>
                                    <option value="danger">Vermelho</option>
                                  </select>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* CHART */}
                      {currentSlide.type === "chart" && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Tipo de Gráfico
                              </label>
                              <select
                                value={currentSlide.chartKind || "bar"}
                                onChange={(e) =>
                                  updateSlide({ chartKind: e.target.value as any })
                                }
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                              >
                                <option value="bar">Barras Verticais (1 série)</option>
                                <option value="comparison">Comparativo (2 séries)</option>
                                <option value="horizontal">Barras Horizontais</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Série 1 (Amarelo)
                              </label>
                              <input
                                type="text"
                                value={currentSlide.primaryLabel || ""}
                                onChange={(e) => updateSlide({ primaryLabel: e.target.value })}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                              />
                            </div>
                            {currentSlide.chartKind === "comparison" && (
                              <div>
                                <label className="block text-[11px] text-zinc-400 mb-1">
                                  Série 2 (Vermelho)
                                </label>
                                <input
                                  type="text"
                                  value={currentSlide.secondaryLabel || ""}
                                  onChange={(e) => updateSlide({ secondaryLabel: e.target.value })}
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                              Dados do Gráfico ({currentSlide.chartData?.length || 0})
                            </span>
                            <button
                              onClick={addChartItem}
                              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-amber-300 flex items-center gap-1"
                            >
                              <Plus size={12} /> Adicionar Barra
                            </button>
                          </div>

                          <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                            {(currentSlide.chartData || []).map((d, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={d.label}
                                  onChange={(e) => updateChartItem(idx, { label: e.target.value })}
                                  placeholder="Etiqueta"
                                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                                />
                                <input
                                  type="number"
                                  step="any"
                                  value={d.value}
                                  onChange={(e) =>
                                    updateChartItem(idx, { value: Number(e.target.value) })
                                  }
                                  className="w-28 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white text-right tabular-nums focus:outline-none focus:border-amber-400"
                                />
                                {currentSlide.chartKind === "comparison" && (
                                  <input
                                    type="number"
                                    step="any"
                                    value={d.secondaryValue ?? 0}
                                    onChange={(e) =>
                                      updateChartItem(idx, {
                                        secondaryValue: Number(e.target.value),
                                      })
                                    }
                                    className="w-28 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white text-right tabular-nums focus:outline-none focus:border-amber-400"
                                  />
                                )}
                                <button
                                  onClick={() => removeChartItem(idx)}
                                  className="p-1.5 text-zinc-500 hover:text-red-400"
                                  title="Remover barra"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* SPREADSHEET TABLE */}
                      {(currentSlide.type === "ranking" ||
                        currentSlide.type === "table" ||
                        currentSlide.type === "cobrancas") && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                              Tabela ({currentSlide.tableRows?.length || 0} linhas ×{" "}
                              {currentSlide.tableHeaders?.length || 0} colunas)
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={addColumn}
                                className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-200 flex items-center gap-1"
                              >
                                <Plus size={12} /> Coluna
                              </button>
                              <button
                                onClick={addRow}
                                className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-amber-300 flex items-center gap-1"
                              >
                                <Plus size={12} /> Linha
                              </button>
                            </div>
                          </div>

                          <div className="overflow-x-auto border border-zinc-800 rounded-lg">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-zinc-950 border-b border-zinc-800">
                                  {(currentSlide.tableHeaders || []).map((h, ci) => (
                                    <th key={ci} className="p-1.5 min-w-[110px]">
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="text"
                                          value={h}
                                          onChange={(e) => updateHeader(ci, e.target.value)}
                                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-[11px] font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                                        />
                                        {(currentSlide.tableHeaders?.length || 0) > 1 && (
                                          <button
                                            onClick={() => removeColumn(ci)}
                                            className="p-0.5 text-zinc-500 hover:text-red-400 shrink-0"
                                            title="Remover coluna"
                                          >
                                            <X size={12} />
                                          </button>
                                        )}
                                      </div>
                                    </th>
                                  ))}
                                  <th className="w-9" />
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-800/70">
                                {(currentSlide.tableRows || []).map((r, ri) => (
                                  <tr key={ri} className="bg-zinc-950/40">
                                    {r.cells.map((c, ci) => (
                                      <td key={ci} className="p-1">
                                        <input
                                          type="text"
                                          value={c}
                                          onChange={(e) => updateCell(ri, ci, e.target.value)}
                                          className="w-full bg-zinc-900/80 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-100 focus:outline-none focus:border-amber-400"
                                        />
                                      </td>
                                    ))}
                                    <td className="p-1 text-center">
                                      <button
                                        onClick={() => removeRow(ri)}
                                        className="p-1 text-zinc-500 hover:text-red-400"
                                        title="Remover linha"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* BULLETS */}
                      {(currentSlide.type === "insights" || currentSlide.type === "closing") && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                              Tópicos ({currentSlide.bullets?.length || 0})
                            </span>
                            <button
                              onClick={addBullet}
                              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-amber-300 flex items-center gap-1"
                            >
                              <Plus size={12} /> Adicionar Tópico
                            </button>
                          </div>
                          <div className="space-y-2">
                            {(currentSlide.bullets || []).map((b, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-zinc-500 w-5 text-center tabular-nums">
                                  {idx + 1}.
                                </span>
                                <input
                                  type="text"
                                  value={b}
                                  onChange={(e) => updateBullet(idx, e.target.value)}
                                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                                />
                                <button
                                  onClick={() => moveBullet(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"
                                  title="Subir"
                                >
                                  <ChevronUp size={14} />
                                </button>
                                <button
                                  onClick={() => moveBullet(idx, 1)}
                                  disabled={idx === (currentSlide.bullets?.length || 0) - 1}
                                  className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"
                                  title="Descer"
                                >
                                  <ChevronDown size={14} />
                                </button>
                                <button
                                  onClick={() => removeBullet(idx)}
                                  className="p-1 text-zinc-500 hover:text-red-400"
                                  title="Remover"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Template Picker Modal */}
      {templateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-bold text-white">
                  Criar Novo Slide
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Escolha um modelo — será inserido logo a seguir ao slide atual ({selectedSlideIdx + 1})
                </p>
              </div>
              <button
                onClick={() => setTemplateModalOpen(false)}
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {templates.map((tpl) => {
                const Icon = tpl.icon;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => insertSlideFromTemplate(tpl)}
                    className="text-left p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-[#f9e100] hover:bg-zinc-900 transition-colors flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <Icon size={18} className="text-[#f9e100]" />
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                        {tpl.category === "dados"
                          ? "Dados reais"
                          : tpl.category === "estrutura"
                          ? "Estrutura"
                          : "Livre"}
                      </span>
                    </div>
                    <div className="text-sm font-display font-bold text-white">{tpl.name}</div>
                    <div className="text-xs text-zinc-400 leading-relaxed">
                      {tpl.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Presenter Modal */}
      {presenting && currentSlide && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4 sm:p-8">
          <button
            onClick={() => setPresenting(false)}
            className="absolute top-4 right-4 p-2 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:text-white"
            title="Fechar (ESC)"
          >
            <X size={20} />
          </button>

          <SlidePreview
            slide={currentSlide}
            index={selectedSlideIdx}
            total={active.slides.length}
            periodLabel={active.periodLabel}
            fullscreen
          />

          <div className="mt-5 flex items-center gap-4">
            <button
              onClick={() => setSelectedSlideIdx((i) => Math.max(0, i - 1))}
              disabled={selectedSlideIdx === 0}
              className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft size={16} /> Anterior
            </button>
            <span className="text-xs text-zinc-400 tabular-nums">
              {selectedSlideIdx + 1} de {active.slides.length}
            </span>
            <button
              onClick={() =>
                setSelectedSlideIdx((i) => Math.min(active.slides.length - 1, i + 1))
              }
              disabled={selectedSlideIdx === active.slides.length - 1}
              className="px-4 py-2 rounded-lg bg-[#f9e100] text-zinc-950 text-xs font-bold flex items-center gap-1 disabled:opacity-40"
            >
              Seguinte <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
