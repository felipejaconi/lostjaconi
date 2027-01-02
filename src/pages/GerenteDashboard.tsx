import React, { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Trophy,
  Wallet,
  Presentation,
  RefreshCw,
  LogOut,
  Calendar,
  Target,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandName } from "../components/Logo";
import api from "../lib/api";
import {
  GerenteCobrancasData,
  GerenteGoalsData,
  GerenteOverviewData,
  formatDatePt,
} from "./gerente/types";
import GerenteOverviewTab from "./gerente/GerenteOverviewTab";
import GerenteComparisonsTab from "./gerente/GerenteComparisonsTab";
import GerenteRankingsTab from "./gerente/GerenteRankingsTab";
import GerenteCobrancasTab from "./gerente/GerenteCobrancasTab";
import GerentePresentationsTab from "./gerente/GerentePresentationsTab";
import GerenteMetasTab from "./gerente/GerenteMetasTab";

type TabId = "visao" | "comparacoes" | "rankings" | "cobrancas" | "metas" | "slides";

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function GerenteDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>("visao");

  const now = new Date();
  const [startDate, setStartDate] = useState(() =>
    toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1))
  );
  const [endDate, setEndDate] = useState(() =>
    toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
  );

  const [overview, setOverview] = useState<GerenteOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [cobrancas, setCobrancas] = useState<GerenteCobrancasData | null>(null);
  const [cobrancasLoading, setCobrancasLoading] = useState(false);
  const [cobrancaStatus, setCobrancaStatus] = useState("aberto");
  const [cobrancaLojaId, setCobrancaLojaId] = useState("");

  const [goals, setGoals] = useState<GerenteGoalsData | null>(null);
  const [goalsLoading, setGoalsLoading] = useState(false);

  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await api.get<GerenteOverviewData>("/gerente/overview", {
        params: { startDate, endDate },
      });
      setOverview(res.data);
    } catch (err: any) {
      setOverviewError(
        err?.response?.data?.error || "Erro ao carregar os indicadores executivos."
      );
    } finally {
      setOverviewLoading(false);
    }
  }, [startDate, endDate]);

  const fetchCobrancas = useCallback(async () => {
    setCobrancasLoading(true);
    try {
      const res = await api.get<GerenteCobrancasData>("/gerente/cobrancas", {
        params: {
          status: cobrancaStatus,
          ...(cobrancaLojaId ? { lojaId: cobrancaLojaId } : {}),
        },
      });
      setCobrancas(res.data);
    } catch {
      // Handled visually in tab
    } finally {
      setCobrancasLoading(false);
    }
  }, [cobrancaStatus, cobrancaLojaId]);

  const fetchGoals = useCallback(async () => {
    setGoalsLoading(true);
    try {
      const res = await api.get<GerenteGoalsData>("/gerente/metas");
      setGoals(res.data);
    } catch {
      // Handled visually in tab
    } finally {
      setGoalsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    fetchCobrancas();
  }, [fetchCobrancas]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const applyPreset = (preset: "mes" | "anterior" | "90d" | "ano") => {
    const today = new Date();
    if (preset === "mes") {
      setStartDate(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
      setEndDate(toIsoDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)));
    } else if (preset === "anterior") {
      setStartDate(toIsoDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)));
      setEndDate(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 0)));
    } else if (preset === "90d") {
      const s = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      setStartDate(toIsoDate(s));
      setEndDate(toIsoDate(today));
    } else {
      setStartDate(`${today.getFullYear()}-01-01`);
      setEndDate(toIsoDate(today));
    }
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
    { id: "visao", label: "Visão Geral", icon: LayoutDashboard },
    { id: "comparacoes", label: "Comparações", icon: ArrowLeftRight },
    { id: "rankings", label: "Rankings", icon: Trophy },
    { id: "cobrancas", label: "Cobranças", icon: Wallet },
    { id: "metas", label: "Metas", icon: Target },
    { id: "slides", label: "Slides", icon: Presentation },
  ];

  const handleRefreshAll = () => {
    fetchOverview();
    fetchCobrancas();
    fetchGoals();
  };

  return (
    <div className="h-full w-full bg-[#09090B] text-zinc-100 flex flex-col overflow-hidden">
      {/* Top Executive Header */}
      <header className="border-b border-zinc-800/90 bg-zinc-950/95 shrink-0">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <BrandName className="text-xl sm:text-2xl leading-none" />
            <span className="hidden sm:inline text-zinc-700">/</span>
            <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-zinc-300 whitespace-nowrap">
              Gerência Geral
            </span>
          </div>

          {/* Primary Navigation (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1 bg-zinc-900/90 border border-zinc-800 rounded-lg p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-[#f9e100] text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Icon size={14} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline text-xs text-zinc-400 mr-1 whitespace-nowrap">
              {user?.name || "Gerente Geral"}
            </span>
            <button
              onClick={handleRefreshAll}
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-zinc-300 hover:text-white transition-colors shrink-0"
              title="Atualizar dados"
            >
              <RefreshCw size={15} className={overviewLoading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={logout}
              className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-red-500/50 text-xs font-semibold text-zinc-300 hover:text-red-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Navigation */}
        <div className="lg:hidden border-t border-zinc-800/70 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-[#f9e100] text-zinc-950"
                    : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                }`}
              >
                <Icon size={13} />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Scrollable Viewport */}
      <main className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Context Title & Period Bar */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-display font-bold text-white tracking-tight">
                {activeTab === "visao" && "Visão Executiva"}
                {activeTab === "comparacoes" && "Comparações"}
                {activeTab === "rankings" && "Rankings & Tabelas"}
                {activeTab === "cobrancas" && "Cobranças"}
                {activeTab === "metas" && "Metas por Loja"}
                {activeTab === "slides" && "Apresentações & Slides"}
              </h1>
              <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                {activeTab === "cobrancas"
                  ? "Contas a receber em aberto de todas as lojas junto ao Armazém Central"
                  : activeTab === "metas"
                  ? `Objetivos mensais e progresso real por unidade (${formatDatePt(startDate)} a ${formatDatePt(endDate)})`
                  : `Período selecionado: ${formatDatePt(startDate)} a ${formatDatePt(endDate)}`}
              </p>
            </div>

            {activeTab !== "cobrancas" && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-semibold">
                  {[
                    { id: "mes" as const, label: "Mês atual" },
                    { id: "anterior" as const, label: "Anterior" },
                    { id: "90d" as const, label: "3 meses" },
                    { id: "ano" as const, label: "Ano" },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyPreset(p.id)}
                      className="px-2.5 py-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5">
                  <Calendar size={13} className="text-zinc-500 shrink-0" />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent text-xs text-white focus:outline-none tabular-nums"
                  />
                  <span className="text-zinc-600 text-xs">→</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent text-xs text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Content States */}
          {overviewError && activeTab !== "cobrancas" ? (
            <div className="bg-red-950/30 border border-red-900/60 rounded-xl p-6 text-sm text-red-200 flex items-center justify-between gap-4">
              <span>{overviewError}</span>
              <button
                onClick={fetchOverview}
                className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Tentar novamente
              </button>
            </div>
          ) : activeTab === "cobrancas" ? (
            <GerenteCobrancasTab
              data={cobrancas}
              loading={cobrancasLoading}
              statusFilter={cobrancaStatus}
              lojaFilter={cobrancaLojaId}
              onStatusChange={setCobrancaStatus}
              onLojaChange={setCobrancaLojaId}
              onRefresh={fetchCobrancas}
            />
          ) : overviewLoading && !overview ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-28 bg-zinc-900/70 border border-zinc-800 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-80 bg-zinc-900/70 border border-zinc-800 rounded-xl animate-pulse" />
            </div>
          ) : overview ? (
            <>
              {activeTab === "visao" && (
                <GerenteOverviewTab
                  data={overview}
                  onNavigateTab={(t) => setActiveTab(t)}
                />
              )}
              {activeTab === "comparacoes" && <GerenteComparisonsTab data={overview} />}
              {activeTab === "rankings" && <GerenteRankingsTab data={overview} />}
              {activeTab === "metas" && (
                <GerenteMetasTab
                  overview={overview}
                  goals={goals}
                  loading={goalsLoading}
                  onGoalsChange={setGoals}
                />
              )}
              {activeTab === "slides" && (
                <GerentePresentationsTab
                  overview={overview}
                  cobrancas={cobrancas}
                  goals={goals}
                />
              )}
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
