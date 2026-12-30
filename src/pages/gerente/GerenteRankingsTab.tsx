import React, { useMemo, useState } from "react";
import { Download, Search, ArrowUpDown, FileSpreadsheet } from "lucide-react";
import { GerenteOverviewData, formatDatePt, formatDelta, formatEur } from "./types";
import { exportCsv, exportTablePdf } from "./exportUtils";

interface Props {
  data: GerenteOverviewData;
}

type RankingKind = "lojas" | "produtos" | "fornecedores" | "centrosCusto" | "contasAnalise";

export default function GerenteRankingsTab({ data }: Props) {
  const [kind, setKind] = useState<RankingKind>("lojas");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<string>("default");
  const [sortAsc, setSortAsc] = useState(false);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(col);
      setSortAsc(col === "nome" || col === "name" || col === "foodCostPct");
    }
  };

  const q = search.trim().toLowerCase();

  const sortedLojas = useMemo(() => {
    const arr = data.rankings.lojas.filter(
      (s) => !q || s.name.toLowerCase().includes(q)
    );
    const key = sortCol === "default" ? "vendasFechos" : sortCol;
    return [...arr].sort((a: any, b: any) => {
      const av = a[key] ?? 0;
      const bv = b[key] ?? 0;
      if (typeof av === "string") return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortAsc ? av - bv : bv - av;
    });
  }, [data.rankings.lojas, q, sortCol, sortAsc]);

  const sortedProdutos = useMemo(() => {
    const arr = data.rankings.produtos.filter(
      (p) => !q || p.nome.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q)
    );
    const key = sortCol === "default" ? "receitaLiquida" : sortCol;
    return [...arr].sort((a: any, b: any) => {
      const av = a[key] ?? 0;
      const bv = b[key] ?? 0;
      if (typeof av === "string") return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortAsc ? av - bv : bv - av;
    });
  }, [data.rankings.produtos, q, sortCol, sortAsc]);

  const sortedFornecedores = useMemo(() => {
    const arr = data.rankings.fornecedores.filter(
      (f) => !q || f.nome.toLowerCase().includes(q)
    );
    const key = sortCol === "default" ? "total" : sortCol;
    return [...arr].sort((a: any, b: any) => {
      const av = a[key] ?? 0;
      const bv = b[key] ?? 0;
      if (typeof av === "string") return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortAsc ? av - bv : bv - av;
    });
  }, [data.rankings.fornecedores, q, sortCol, sortAsc]);

  const sortedCentros = useMemo(() => {
    const src = kind === "centrosCusto" ? data.rankings.centrosCusto : data.rankings.contasAnalise;
    const arr = src.filter((c) => !q || c.nome.toLowerCase().includes(q));
    const key = sortCol === "default" ? "total" : sortCol;
    return [...arr].sort((a: any, b: any) => {
      const av = a[key] ?? 0;
      const bv = b[key] ?? 0;
      if (typeof av === "string") return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortAsc ? av - bv : bv - av;
    });
  }, [data.rankings.centrosCusto, data.rankings.contasAnalise, kind, q, sortCol, sortAsc]);

  const getExportData = () => {
    if (kind === "lojas") {
      return {
        title: "Ranking de Lojas",
        headers: ["#", "Loja", "Vendas", "Var. %", "Compras", "Food Cost %", "Desp. Fin.", "Pedidos", "A Receber"],
        rows: sortedLojas.map((s, i) => [
          i + 1,
          s.name,
          formatEur(s.vendasFechos),
          formatDelta(s.vendasDeltaPct),
          formatEur(s.comprasArmazem),
          `${s.foodCostPct.toFixed(1)}%`,
          formatEur(s.despesasFinanceiro),
          s.numPedidos,
          formatEur(s.receberAberto),
        ]),
        numericColumns: [0, 2, 3, 4, 5, 6, 7, 8],
      };
    }
    if (kind === "produtos") {
      return {
        title: "Ranking de Produtos",
        headers: ["#", "Produto", "Categoria", "Qtd", "Receita Líq.", "Custo Total", "Lucro Bruto", "Margem %", "Lojas"],
        rows: sortedProdutos.map((p, i) => [
          i + 1,
          p.nome,
          p.categoria,
          `${p.quantidade.toFixed(2)} ${p.unidade}`,
          formatEur(p.receitaLiquida),
          formatEur(p.custoTotal),
          formatEur(p.lucroBruto),
          `${p.margemPct.toFixed(1)}%`,
          p.numLojas,
        ]),
        numericColumns: [0, 3, 4, 5, 6, 7, 8],
      };
    }
    if (kind === "fornecedores") {
      return {
        title: "Ranking de Fornecedores",
        headers: ["#", "Fornecedor", "Origem", "Faturas", "Total", "Pendente", "Vencido"],
        rows: sortedFornecedores.map((f, i) => [
          i + 1,
          f.nome,
          f.origem,
          f.numFaturas,
          formatEur(f.total),
          formatEur(f.pendente),
          formatEur(f.vencido),
        ]),
        numericColumns: [0, 3, 4, 5, 6],
      };
    }
    return {
      title: kind === "centrosCusto" ? "Ranking de Centros de Custo" : "Ranking de Contas de Análise",
      headers: ["#", "Classificação", "Nº Faturas", "Total"],
      rows: sortedCentros.map((c, i) => [i + 1, c.nome, c.numFaturas, formatEur(c.total)]),
      numericColumns: [0, 2, 3],
    };
  };

  const tabs: Array<{ id: RankingKind; label: string }> = [
    { id: "lojas", label: "Lojas" },
    { id: "produtos", label: "Produtos" },
    { id: "fornecedores", label: "Fornecedores" },
    { id: "centrosCusto", label: "Centros de Custo" },
    { id: "contasAnalise", label: "Contas de Análise" },
  ];

  const SortTh = ({ label, col, right = true }: { label: string; col: string; right?: boolean }) => (
    <th
      onClick={() => handleSort(col)}
      className={`px-4 py-3 font-semibold cursor-pointer hover:text-white transition-colors select-none whitespace-nowrap ${
        right ? "text-right" : "text-left"
      }`}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <ArrowUpDown size={11} className={sortCol === col ? "text-amber-300" : "opacity-40"} />
      </span>
    </th>
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setKind(t.id);
                setSortCol("default");
                setSortAsc(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                kind === t.id
                  ? "bg-[#f9e100] text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar..."
              className="pl-8 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 w-44 sm:w-56"
            />
          </div>
          <button
            onClick={() => {
              const exp = getExportData();
              exportCsv(`ranking_${kind}_lostwind`, exp.headers, exp.rows);
            }}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet size={14} /> CSV
          </button>
          <button
            onClick={() => {
              const exp = getExportData();
              exportTablePdf({
                title: exp.title,
                subtitle: `${formatDatePt(data.period.startDate)} a ${formatDatePt(data.period.endDate)}`,
                headers: exp.headers,
                rows: exp.rows,
                filename: `ranking_${kind}_lostwind`,
                numericColumns: exp.numericColumns,
              });
            }}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download size={14} /> PDF
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          {kind === "lojas" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                  <th className="px-4 py-3 text-left font-semibold w-10">#</th>
                  <SortTh label="Loja" col="name" right={false} />
                  <SortTh label="Vendas" col="vendasFechos" />
                  <SortTh label="Var." col="vendasDeltaPct" />
                  <SortTh label="Compras" col="comprasArmazem" />
                  <SortTh label="Food Cost" col="foodCostPct" />
                  <SortTh label="Desp. Fin." col="despesasFinanceiro" />
                  <SortTh label="Pedidos" col="numPedidos" />
                  <SortTh label="A Receber" col="receberAberto" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                {sortedLojas.map((s, i) => (
                  <tr key={s.id} className="hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 text-zinc-500 font-semibold">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-zinc-100 whitespace-nowrap">
                      {s.name}
                      {s.isInternal && <span className="ml-2 text-[10px] text-zinc-500">Interna</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right text-white font-semibold whitespace-nowrap">{formatEur(s.vendasFechos)}</td>
                    <td className={`px-4 py-2.5 text-right font-semibold whitespace-nowrap ${
                      s.vendasDeltaPct === null ? "text-zinc-500" : s.vendasDeltaPct >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}>{formatDelta(s.vendasDeltaPct)}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-300 whitespace-nowrap">{formatEur(s.comprasArmazem)}</td>
                    <td className={`px-4 py-2.5 text-right font-semibold whitespace-nowrap ${
                      s.foodCostPct > 42 ? "text-red-400" : s.foodCostPct > 35 ? "text-amber-400" : "text-zinc-200"
                    }`}>{s.vendasFechos > 0 ? `${s.foodCostPct.toFixed(1)}%` : "—"}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-300 whitespace-nowrap">{formatEur(s.despesasFinanceiro)}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-300">{s.numPedidos}</td>
                    <td className={`px-4 py-2.5 text-right font-semibold whitespace-nowrap ${s.receberAberto > 0 ? "text-amber-400" : "text-zinc-500"}`}>
                      {formatEur(s.receberAberto)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {kind === "produtos" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                  <th className="px-4 py-3 text-left font-semibold w-10">#</th>
                  <SortTh label="Produto" col="nome" right={false} />
                  <SortTh label="Categoria" col="categoria" right={false} />
                  <SortTh label="Qtd" col="quantidade" />
                  <SortTh label="Receita Líq." col="receitaLiquida" />
                  <SortTh label="Custo" col="custoTotal" />
                  <SortTh label="Lucro Bruto" col="lucroBruto" />
                  <SortTh label="Margem" col="margemPct" />
                  <SortTh label="Lojas" col="numLojas" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                {sortedProdutos.map((p, i) => (
                  <tr key={p.id} className="hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 text-zinc-500 font-semibold">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-zinc-100 whitespace-nowrap">{p.nome}</td>
                    <td className="px-4 py-2.5 text-zinc-400 whitespace-nowrap">{p.categoria}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-200 whitespace-nowrap">{p.quantidade.toFixed(1)} {p.unidade}</td>
                    <td className="px-4 py-2.5 text-right text-white font-semibold whitespace-nowrap">{formatEur(p.receitaLiquida)}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-400 whitespace-nowrap">{formatEur(p.custoTotal)}</td>
                    <td className={`px-4 py-2.5 text-right font-semibold whitespace-nowrap ${p.lucroBruto >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {formatEur(p.lucroBruto)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-200 whitespace-nowrap">{p.margemPct.toFixed(1)}%</td>
                    <td className="px-4 py-2.5 text-right text-zinc-400">{p.numLojas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {kind === "fornecedores" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                  <th className="px-4 py-3 text-left font-semibold w-10">#</th>
                  <SortTh label="Fornecedor" col="nome" right={false} />
                  <th className="px-4 py-3 text-left font-semibold">Origem</th>
                  <SortTh label="Faturas" col="numFaturas" />
                  <SortTh label="Total" col="total" />
                  <SortTh label="Pendente" col="pendente" />
                  <SortTh label="Vencido" col="vencido" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                {sortedFornecedores.map((f, i) => (
                  <tr key={f.id} className="hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 text-zinc-500 font-semibold">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-zinc-100 whitespace-nowrap">{f.nome}</td>
                    <td className="px-4 py-2.5 text-zinc-400 whitespace-nowrap">{f.origem}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-300">{f.numFaturas}</td>
                    <td className="px-4 py-2.5 text-right text-white font-semibold whitespace-nowrap">{formatEur(f.total)}</td>
                    <td className={`px-4 py-2.5 text-right whitespace-nowrap ${f.pendente > 0 ? "text-amber-400 font-medium" : "text-zinc-500"}`}>
                      {formatEur(f.pendente)}
                    </td>
                    <td className={`px-4 py-2.5 text-right whitespace-nowrap ${f.vencido > 0 ? "text-red-400 font-semibold" : "text-zinc-500"}`}>
                      {formatEur(f.vencido)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(kind === "centrosCusto" || kind === "contasAnalise") && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/40">
                  <th className="px-4 py-3 text-left font-semibold w-10">#</th>
                  <SortTh label={kind === "centrosCusto" ? "Centro de Custo" : "Conta de Análise"} col="nome" right={false} />
                  <SortTh label="Nº Faturas" col="numFaturas" />
                  <SortTh label="Total" col="total" />
                  {kind === "centrosCusto" && <SortTh label="Pendente" col="pendente" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-xs tabular-nums">
                {sortedCentros.map((c, i) => (
                  <tr key={c.nome} className="hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 text-zinc-500 font-semibold">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-zinc-100 whitespace-nowrap">{c.nome}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-300">{c.numFaturas}</td>
                    <td className="px-4 py-2.5 text-right text-white font-semibold whitespace-nowrap">{formatEur(c.total)}</td>
                    {kind === "centrosCusto" && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${(c.pendente || 0) > 0 ? "text-amber-400 font-medium" : "text-zinc-500"}`}>
                        {formatEur(c.pendente || 0)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
