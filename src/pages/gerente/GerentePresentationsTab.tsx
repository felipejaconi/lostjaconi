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
} from "lucide-react";
import api from "../../lib/api";
import {
  ExecutivePresentation,
  ExecutiveSlide,
  GerenteCobrancasData,
  GerenteOverviewData,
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
}

function SlidePreview({
  slide,
  index,
  total,
  periodLabel,
  fullscreen = false,
}: {
  slide: ExecutiveSlide;
  index: number;
  total: number;
  periodLabel: string;
  fullscreen?: boolean;
}) {
  return (
    <div
      className={`w-full aspect-[16/9] bg-[#09090B] border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between relative ${
        fullscreen ? "max-h-[82vh] max-w-[146vh] border-zinc-700" : ""
      }`}
    >
      <div
        className={`h-1.5 w-full shrink-0 ${
          slide.type === "cover" || slide.type === "closing" ? "bg-[#f9e100]" : "bg-[#e31e24]"
        }`}
      />

      {slide.type === "cover" ? (
        <div className="flex-1 flex flex-col justify-center px-[7%] py-[6%]">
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
          <div className="mt-10 text-[11px] sm:text-xs text-zinc-500">
            {periodLabel} · Gerência Geral
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col px-[5%] py-[3.5%] min-h-0 overflow-hidden">
          <div className="shrink-0 mb-3">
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
          </div>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col justify-center">
            {slide.type === "kpis" && slide.metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {slide.metrics.slice(0, 6).map((m, i) => (
                  <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-4">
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
              <div className="space-y-3 overflow-hidden">
                {slide.metrics && (
                  <div className="grid grid-cols-4 gap-2">
                    {slide.metrics.slice(0, 4).map((m, i) => (
                      <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
                        <div className="text-[9px] text-zinc-400 truncate">
                          {m.label} ({m.delta})
                        </div>
                        <div
                          className={`text-xs sm:text-sm font-bold tabular-nums mt-0.5 truncate ${
                            m.tone === "danger"
                              ? "text-red-400"
                              : m.tone === "warning"
                              ? "text-amber-400"
                              : "text-white"
                          }`}
                        >
                          {m.value}
                        </div>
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
                            <th key={i} className="px-2.5 py-1.5 text-left whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {slide.tableRows.slice(0, 8).map((r, ri) => (
                          <tr key={ri} className={ri % 2 === 0 ? "bg-zinc-900/70" : "bg-zinc-950/60"}>
                            {r.cells.map((c, ci) => (
                              <td key={ci} className="px-2.5 py-1.5 text-zinc-200 whitespace-nowrap">
                                {c}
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
                          <th key={i} className="px-2.5 py-1.5 text-left whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {slide.tableRows.slice(0, 10).map((r, ri) => (
                        <tr key={ri} className={ri % 2 === 0 ? "bg-zinc-900/70" : "bg-zinc-950/60"}>
                          {r.cells.map((c, ci) => (
                            <td key={ci} className="px-2.5 py-1.5 text-zinc-200 whitespace-nowrap">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {(slide.type === "insights" || slide.type === "closing") && slide.bullets && (
              <div className="space-y-2 overflow-auto">
                {slide.bullets.slice(0, 7).map((b, bi) => (
                  <div
                    key={bi}
                    className="bg-zinc-900/80 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-[11px] sm:text-xs text-zinc-200 leading-relaxed"
                  >
                    {b}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="px-[5%] py-2 border-t border-zinc-900 flex items-center justify-between text-[10px] text-zinc-500 shrink-0">
        <span>Grupo Lost Wind · {periodLabel}</span>
        <span className="tabular-nums">
          {index + 1} / {total}
        </span>
      </div>
    </div>
  );
}

export default function GerentePresentationsTab({ overview, cobrancas }: Props) {
  const [savedList, setSavedList] = useState<ExecutivePresentation[]>([]);
  const [active, setActive] = useState<ExecutivePresentation>(() =>
    generateExecutiveSlides(overview, cobrancas)
  );
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [presenting, setPresenting] = useState(false);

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

  const handleGenerate = () => {
    const generated = generateExecutiveSlides(overview, cobrancas);
    setActive(generated);
    setSelectedSlideIdx(0);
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
  };

  const addCustomSlide = () => {
    const newSlide: ExecutiveSlide = {
      id: `sl-custom-${Date.now()}`,
      type: "insights",
      badge: "NOVO SLIDE",
      title: "Tópico Executivo",
      subtitle: "Resumo e decisões",
      bullets: ["Escreva aqui o primeiro ponto de discussão.", "Adicione metas, datas ou responsáveis."],
      notes: "",
    };
    setActive((prev) => ({ ...prev, slides: [...prev.slides, newSlide] }));
    setSelectedSlideIdx(active.slides.length);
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
  };

  const removeSlide = (idx: number) => {
    if (active.slides.length <= 1) return;
    const next = active.slides.filter((_, i) => i !== idx);
    setActive((prev) => ({ ...prev, slides: next }));
    setSelectedSlideIdx(Math.min(idx, next.length - 1));
  };

  const handleExportPptx = async () => {
    setExportingPptx(true);
    try {
      await exportPresentationPptx(active);
    } finally {
      setExportingPptx(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px]">
          <input
            type="text"
            value={active.title}
            onChange={(e) => setActive((prev) => ({ ...prev, title: e.target.value }))}
            className="w-full bg-transparent text-base font-display font-bold text-white border-b border-transparent hover:border-zinc-700 focus:border-amber-400 focus:outline-none pb-0.5"
            placeholder="Título da apresentação"
          />
          <div className="text-xs text-zinc-500 mt-0.5">
            {active.slides.length} slides · {active.periodLabel}
            {active.id ? " · Guardada na nuvem" : " · Rascunho ainda não guardado"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            {savedFeedback ? "Guardado" : "Guardar"}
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
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Slides ({active.slides.length})
              </span>
              <button
                onClick={addCustomSlide}
                className="text-xs text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1"
              >
                <Plus size={13} /> Slide
              </button>
            </div>
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto custom-scrollbar pr-1">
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
                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => moveSlide(idx, -1)}
                        className="p-0.5 hover:text-white disabled:opacity-30"
                        disabled={idx === 0}
                        title="Mover para cima"
                      >
                        <ChevronUp size={12} />
                      </button>
                      <button
                        onClick={() => moveSlide(idx, 1)}
                        className="p-0.5 hover:text-white disabled:opacity-30"
                        disabled={idx === active.slides.length - 1}
                        title="Mover para baixo"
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
                    {s.type}
                  </div>
                </div>
              ))}
            </div>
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
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{pres.title}</div>
                      <div className="text-[10px] text-zinc-500 truncate">
                        {pres.slides?.length || 0} slides · {new Date(pres.updatedAt).toLocaleDateString("pt-PT")}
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

        {/* Center/Right: Live 16:9 Slide Preview + Inline Editor */}
        <div className="xl:col-span-9 space-y-4">
          {currentSlide && (
            <>
              <SlidePreview
                slide={currentSlide}
                index={selectedSlideIdx}
                total={active.slides.length}
                periodLabel={active.periodLabel}
              />

              <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Editar Slide {selectedSlideIdx + 1}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Etiqueta superior</label>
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

                {(currentSlide.type === "insights" || currentSlide.type === "closing") && (
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Pontos (um por linha)
                    </label>
                    <textarea
                      rows={5}
                      value={(currentSlide.bullets || []).join("\n")}
                      onChange={(e) =>
                        updateSlide({
                          bullets: e.target.value
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 leading-relaxed"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Notas do apresentador (incluídas no ficheiro PPTX)
                  </label>
                  <textarea
                    rows={2}
                    value={currentSlide.notes || ""}
                    onChange={(e) => updateSlide({ notes: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-400"
                    placeholder="Comentários para guiar a reunião..."
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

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
