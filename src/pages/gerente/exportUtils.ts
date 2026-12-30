import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import PptxGenJS from "pptxgenjs";
import {
  CobrancaStoreSummary,
  ExecutivePresentation,
  ExecutiveSlide,
  GerenteCobrancasData,
  GerenteOverviewData,
  formatDatePt,
  formatDelta,
  formatEur,
} from "./types";

function safeFilename(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "relatorio";
}

export function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? "");
    if (/[";\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(";"),
    ...rows.map((r) => r.map(escapeCell).join(";")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFilename(filename)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTablePdf(options: {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  filename: string;
  orientation?: "portrait" | "landscape";
  numericColumns?: number[];
}) {
  const doc = new jsPDF({
    orientation: options.orientation || "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(12, 12, 14);
  doc.rect(0, 0, pageWidth, 24, "F");

  doc.setTextColor(249, 225, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("GRUPO LOST WIND  ·  GERÊNCIA GERAL", 14, 9);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(options.title, 14, 17);

  doc.setTextColor(180, 180, 190);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const dateText = `Emitido em ${new Date().toLocaleString("pt-PT")}`;
  doc.text(dateText, pageWidth - 14, 10, { align: "right" });
  if (options.subtitle) {
    doc.text(options.subtitle, pageWidth - 14, 17, { align: "right" });
  }

  const columnStyles: Record<number, any> = {};
  (options.numericColumns || []).forEach((idx) => {
    columnStyles[idx] = { halign: "right" };
  });

  autoTable(doc, {
    startY: 30,
    head: [options.headers],
    body: options.rows.map((r) => r.map((c) => String(c ?? ""))),
    theme: "striped",
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [24, 24, 27],
      lineColor: [228, 228, 231],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [24, 24, 27],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [248, 248, 250],
    },
    columnStyles,
    margin: { left: 14, right: 14, bottom: 14 },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 130);
    doc.text(
      `Lost Wind Unipessoal, Lda.  ·  Documento confidencial de gestão  ·  Página ${i}/${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 6,
      { align: "center" }
    );
  }

  doc.save(`${safeFilename(options.filename)}.pdf`);
}

export function exportCobrancasPdf(data: GerenteCobrancasData, filterLabel: string) {
  const rows: Array<Array<string>> = [];
  for (const loja of data.resumoPorLoja) {
    for (const p of loja.pedidos) {
      rows.push([
        loja.lojaNome,
        `#${p.id}`,
        formatDatePt(p.data),
        p.status.toUpperCase(),
        `${p.diasAberto} d`,
        formatEur(p.subtotal),
        formatEur(p.iva),
        formatEur(p.totalComIva),
      ]);
    }
  }
  rows.push([
    "TOTAL GERAL",
    `${data.summary.numPedidosAbertos} pedidos`,
    "",
    "",
    "",
    "",
    "",
    formatEur(data.summary.totalGeralAberto),
  ]);

  exportTablePdf({
    title: "Mapa Executivo de Cobranças",
    subtitle: filterLabel,
    headers: ["Loja", "Pedido", "Data", "Estado", "Dias", "Subtotal", "IVA", "Total c/ IVA"],
    rows,
    filename: `cobrancas_lostwind_${new Date().toISOString().slice(0, 10)}`,
    orientation: "landscape",
    numericColumns: [4, 5, 6, 7],
  });
}

export function buildCobrancaMessage(store: CobrancaStoreSummary): string {
  const header = `Bom dia, ${store.managerName || `equipa ${store.lojaNome}`}.\n\n`;
  const intro = `Segue o resumo dos pedidos em aberto da loja ${store.lojaNome} junto ao Armazém Central Lost Wind:\n\n`;
  const lines = store.pedidos
    .slice(0, 15)
    .map(
      (p) =>
        `• Pedido #${p.id} (${formatDatePt(p.data)} · ${p.diasAberto} dias) — ${formatEur(p.totalComIva)}`
    )
    .join("\n");
  const extra =
    store.pedidos.length > 15
      ? `\n• ... e mais ${store.pedidos.length - 15} pedido(s) em aberto.`
      : "";
  const footer = `\n\nTotal em aberto (c/ IVA): ${formatEur(store.totalComIva)}\nPedidos pendentes: ${store.numPedidos}\n\nAgradecemos confirmação da previsão de liquidação.\nCom os melhores cumprimentos,\nGerência Geral — Grupo Lost Wind`;
  return header + intro + lines + extra + footer;
}

export function generateExecutiveSlides(
  overview: GerenteOverviewData,
  cobrancas: GerenteCobrancasData | null,
  customTitle?: string
): ExecutivePresentation {
  const periodLabel = `${formatDatePt(overview.period.startDate)} a ${formatDatePt(overview.period.endDate)}`;
  const compareLabel = `${formatDatePt(overview.comparePeriod.startDate)} a ${formatDatePt(overview.comparePeriod.endDate)}`;
  const k = overview.kpis;
  const commercialStores = overview.stores.filter((s) => !s.isInternal);

  const slides: ExecutiveSlide[] = [
    {
      id: `sl-cover-${Date.now()}`,
      type: "cover",
      badge: "RELATÓRIO EXECUTIVO · GRUPO LOST WIND",
      title: customTitle || `Fecho & Performance Executiva`,
      subtitle: `Análise consolidada de lojas, compras, food cost e cobranças · ${periodLabel}`,
      notes: `Apresentação gerada automaticamente com dados reais do ERP Lost Wind (comparativo: ${compareLabel}).`,
    },
    {
      id: `sl-kpis-${Date.now()}`,
      type: "kpis",
      badge: "INDICADORES-CHAVE",
      title: "Visão Geral do Período",
      subtitle: `Comparativo direto face a ${compareLabel}`,
      metrics: [
        {
          label: "Vendas (Fechos de Caixa)",
          value: formatEur(k.vendasFechos),
          delta: formatDelta(k.vendasDeltaPct),
          tone: (k.vendasDeltaPct ?? 0) >= 0 ? "positive" : "warning",
        },
        {
          label: "Compras Armazém (c/ IVA)",
          value: formatEur(k.comprasArmazem),
          delta: formatDelta(k.comprasDeltaPct),
          tone: "neutral",
        },
        {
          label: "Food Cost Global",
          value: `${k.foodCostPct.toFixed(1)}%`,
          delta: k.foodCostDeltaPp !== null ? formatDelta(k.foodCostDeltaPp, " p.p.") : "—",
          tone: k.foodCostPct > 40 ? "danger" : k.foodCostPct > 35 ? "warning" : "positive",
        },
        {
          label: "Despesas Financeiras",
          value: formatEur(k.despesasFinanceiro),
          delta: formatDelta(k.despesasDeltaPct),
          tone: "neutral",
        },
        {
          label: "A Receber (Lojas)",
          value: formatEur(k.totalReceberAberto),
          delta: `${formatEur(k.totalReceberVencido)} vencido`,
          tone: k.totalReceberAberto > 0 ? "warning" : "positive",
        },
        {
          label: "A Pagar (Vencido)",
          value: formatEur(k.totalPagarVencido),
          delta: `Total aberto: ${formatEur(k.totalPagarAberto)}`,
          tone: k.totalPagarVencido > 0 ? "danger" : "positive",
        },
      ],
      notes: "Rever em especial o Food Cost global e o saldo a receber das lojas.",
    },
    {
      id: `sl-trend-${Date.now()}`,
      type: "chart",
      badge: "EVOLUÇÃO MENSAL",
      title: "Vendas vs. Compras no Armazém (6 Meses)",
      subtitle: "Tendência consolidada de faturação real vs. abastecimento interno",
      chartKind: "comparison",
      primaryLabel: "Vendas",
      secondaryLabel: "Compras Armazém",
      chartData: overview.monthlySeries.map((m) => ({
        label: m.label,
        value: m.vendas,
        secondaryValue: m.comprasArmazem,
      })),
      notes: "Identificar meses com desvio entre compras de armazém e faturamento.",
    },
    {
      id: `sl-ranking-${Date.now()}`,
      type: "ranking",
      badge: "RANKING DE LOJAS",
      title: "Performance por Unidade Comercial",
      subtitle: "Ordenado por volume de vendas nos fechos de caixa",
      tableHeaders: ["#", "Loja", "Vendas", "Var.", "Compras", "Food Cost", "Em Aberto"],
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
      notes: "Dar destaque às lojas acima de 40% de Food Cost ou com queda superior a 10%.",
    },
    {
      id: `sl-products-${Date.now()}`,
      type: "table",
      badge: "TOP PRODUTOS",
      title: "Produtos de Maior Faturação no Armazém",
      subtitle: "Top 10 referências por receita líquida no período",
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
      notes: "Avaliar margens negativas ou baixas nos itens de maior saída.",
    },
    {
      id: `sl-suppliers-${Date.now()}`,
      type: "chart",
      badge: "FORNECEDORES",
      title: "Top 8 Fornecedores por Volume",
      subtitle: "Concentração de compras e serviços (armazém + financeiro)",
      chartKind: "horizontal",
      primaryLabel: "Total Faturado",
      chartData: overview.rankings.fornecedores.slice(0, 8).map((f) => ({
        label: f.nome.length > 22 ? `${f.nome.slice(0, 21)}…` : f.nome,
        value: f.total,
      })),
      notes: "Base para renegociação de prazos e condições comerciais.",
    },
  ];

  if (cobrancas && cobrancas.resumoPorLoja.length > 0) {
    slides.push({
      id: `sl-cobrancas-${Date.now()}`,
      type: "cobrancas",
      badge: "GESTÃO DE COBRANÇAS",
      title: "Contas a Receber das Lojas",
      subtitle: `Total em aberto: ${formatEur(cobrancas.summary.totalGeralAberto)} · ${cobrancas.summary.numPedidosAbertos} pedidos`,
      metrics: [
        { label: "0–7 dias", value: formatEur(cobrancas.aging.atual_0_7.valor), delta: `${cobrancas.aging.atual_0_7.count} ped.`, tone: "neutral" },
        { label: "8–15 dias", value: formatEur(cobrancas.aging.atraso_8_15.valor), delta: `${cobrancas.aging.atraso_8_15.count} ped.`, tone: "warning" },
        { label: "16–30 dias", value: formatEur(cobrancas.aging.atraso_16_30.valor), delta: `${cobrancas.aging.atraso_16_30.count} ped.`, tone: "warning" },
        { label: "> 30 dias", value: formatEur(cobrancas.aging.critico_30_mais.valor), delta: `${cobrancas.aging.critico_30_mais.count} ped.`, tone: "danger" },
      ],
      tableHeaders: ["Loja", "Pedidos", "Atraso Máx.", "Total c/ IVA", "Prioridade"],
      tableRows: cobrancas.resumoPorLoja.slice(0, 8).map((r) => ({
        cells: [
          r.lojaNome,
          String(r.numPedidos),
          `${r.maiorAtrasoDias} dias`,
          formatEur(r.totalComIva),
          r.urgencia.toUpperCase(),
        ],
      })),
      notes: "Priorizar liquidação imediata dos saldos com mais de 15 dias em aberto.",
    });
  }

  slides.push({
    id: `sl-insights-${Date.now()}`,
    type: "insights",
    badge: "DIAGNÓSTICO AUTOMÁTICO",
    title: "Principais Conclusões & Pontos de Atenção",
    subtitle: "Síntese apurada diretamente a partir dos dados consolidados",
    bullets: overview.insights.map((i) => `${i.title}: ${i.detail}`),
    notes: "Alinhar planos de ação e responsáveis durante a reunião de gestão.",
  });

  slides.push({
    id: `sl-closing-${Date.now()}`,
    type: "closing",
    badge: "PRÓXIMOS PASSOS",
    title: "Plano de Ação & Encerramento",
    subtitle: "Decisões prioritárias para o próximo ciclo operacional",
    bullets: [
      "Rever lojas com Food Cost acima da meta e reforçar inventários semanais.",
      "Executar agenda de cobranças para regularizar saldos acima de 15 dias.",
      "Renegociar condições comerciais com os principais fornecedores do trimestre.",
      "Acompanhar evolução diária de caixa e diferenças de fecho por unidade.",
    ],
    notes: "Registar prazos e responsáveis após a reunião executiva.",
  });

  return {
    id: "",
    title: customTitle || `Apresentação Executiva (${periodLabel})`,
    subtitle: `Grupo Lost Wind · Comparativo vs ${compareLabel}`,
    periodLabel,
    startDate: overview.period.startDate,
    endDate: overview.period.endDate,
    author: "Gerente Geral",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    slides,
  };
}

export async function exportPresentationPptx(pres: ExecutivePresentation): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = pres.author || "Gerente Geral";
  pptx.company = "Lost Wind Unipessoal, Lda.";
  pptx.title = pres.title;

  const BG = "09090B";
  const SURFACE = "141418";
  const BORDER = "27272A";
  const GOLD = "F9E100";
  const RED = "E31E24";
  const WHITE = "F4F4F5";
  const MUTED = "A1A1AA";
  const GREEN = "22C55E";
  const AMBER = "F59E0B";

  for (let i = 0; i < pres.slides.length; i++) {
    const s = pres.slides[i];
    const slide = pptx.addSlide();
    slide.background = { color: BG };

    // Top accent bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.06,
      fill: { color: s.type === "cover" || s.type === "closing" ? GOLD : RED },
    });

    if (s.type === "cover") {
      slide.addText("GRUPO LOST WIND", {
        x: 0.7,
        y: 1.5,
        w: 8.6,
        h: 0.4,
        fontFace: "Arial",
        fontSize: 13,
        bold: true,
        color: GOLD,
        charSpacing: 3,
      });
      slide.addText(s.title, {
        x: 0.7,
        y: 2.05,
        w: 8.6,
        h: 1.2,
        fontFace: "Arial",
        fontSize: 34,
        bold: true,
        color: WHITE,
      });
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.7,
          y: 3.35,
          w: 8.2,
          h: 0.8,
          fontFace: "Arial",
          fontSize: 14,
          color: MUTED,
        });
      }
      slide.addText(`${pres.periodLabel || ""}  ·  ${pres.author || "Gerente Geral"}`, {
        x: 0.7,
        y: 4.9,
        w: 8.6,
        h: 0.35,
        fontFace: "Arial",
        fontSize: 11,
        color: MUTED,
      });
      if (s.notes) slide.addNotes(s.notes);
      continue;
    }

    // Standard header
    if (s.badge) {
      slide.addText(s.badge, {
        x: 0.6,
        y: 0.3,
        w: 8.2,
        h: 0.25,
        fontFace: "Arial",
        fontSize: 9,
        bold: true,
        color: GOLD,
        charSpacing: 1.5,
      });
    }
    slide.addText(s.title, {
      x: 0.6,
      y: 0.55,
      w: 8.8,
      h: 0.5,
      fontFace: "Arial",
      fontSize: 22,
      bold: true,
      color: WHITE,
    });
    if (s.subtitle) {
      slide.addText(s.subtitle, {
        x: 0.6,
        y: 1.02,
        w: 8.8,
        h: 0.3,
        fontFace: "Arial",
        fontSize: 10.5,
        color: MUTED,
      });
    }

    if (s.type === "kpis" && s.metrics?.length) {
      const cols = 3;
      const cardW = 2.8;
      const cardH = 1.65;
      const gapX = 0.2;
      const gapY = 0.25;
      s.metrics.slice(0, 6).forEach((m, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = 0.6 + col * (cardW + gapX);
        const y = 1.55 + row * (cardH + gapY);
        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w: cardW,
          h: cardH,
          fill: { color: SURFACE },
          line: { color: BORDER, width: 0.75 },
          rectRadius: 0.08,
        });
        slide.addText(m.label.toUpperCase(), {
          x: x + 0.18,
          y: y + 0.2,
          w: cardW - 0.36,
          h: 0.3,
          fontFace: "Arial",
          fontSize: 8.5,
          bold: true,
          color: MUTED,
        });
        slide.addText(m.value, {
          x: x + 0.18,
          y: y + 0.58,
          w: cardW - 0.36,
          h: 0.5,
          fontFace: "Arial",
          fontSize: 20,
          bold: true,
          color: WHITE,
        });
        if (m.delta) {
          const deltaColor =
            m.tone === "positive"
              ? GREEN
              : m.tone === "danger"
              ? RED
              : m.tone === "warning"
              ? AMBER
              : MUTED;
          slide.addText(m.delta, {
            x: x + 0.18,
            y: y + 1.15,
            w: cardW - 0.36,
            h: 0.3,
            fontFace: "Arial",
            fontSize: 10,
            bold: true,
            color: deltaColor,
          });
        }
      });
    } else if (s.type === "chart" && s.chartData?.length) {
      const labels = s.chartData.map((d) => d.label);
      const chartSeries: Array<{ name: string; labels: string[]; values: number[] }> = [
        {
          name: s.primaryLabel || "Série 1",
          labels,
          values: s.chartData.map((d) => Number(d.value || 0)),
        },
      ];
      if (s.chartKind === "comparison") {
        chartSeries.push({
          name: s.secondaryLabel || "Série 2",
          labels,
          values: s.chartData.map((d) => Number(d.secondaryValue || 0)),
        });
      }
      slide.addChart(
        s.chartKind === "horizontal" ? pptx.ChartType.bar : pptx.ChartType.bar,
        chartSeries,
        {
          x: 0.6,
          y: 1.5,
          w: 8.8,
          h: 3.65,
          barDir: s.chartKind === "horizontal" ? "bar" : "col",
          barGrouping: "clustered",
          chartColors: [GOLD, RED],
          showLegend: s.chartKind === "comparison",
          legendPos: "t",
          legendColor: WHITE,
          catAxisLabelColor: MUTED,
          valAxisLabelColor: MUTED,
          catAxisLabelFontSize: 9,
          valAxisLabelFontSize: 9,
          valGridLine: { color: "27272A", style: "solid", size: 0.5 },
          showValue: s.chartKind !== "comparison",
          dataLabelColor: WHITE,
          dataLabelFontSize: 8,
        }
      );
    } else if (s.type === "cobrancas") {
      if (s.metrics?.length) {
        const w = 2.08;
        s.metrics.slice(0, 4).forEach((m, idx) => {
          const x = 0.6 + idx * (w + 0.16);
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 1.48,
            w,
            h: 0.92,
            fill: { color: SURFACE },
            line: { color: BORDER, width: 0.75 },
            rectRadius: 0.06,
          });
          slide.addText(`${m.label} (${m.delta || ""})`, {
            x: x + 0.12,
            y: 1.58,
            w: w - 0.24,
            h: 0.24,
            fontSize: 8,
            color: MUTED,
          });
          slide.addText(m.value, {
            x: x + 0.12,
            y: 1.88,
            w: w - 0.24,
            h: 0.36,
            fontSize: 15,
            bold: true,
            color:
              m.tone === "danger" ? RED : m.tone === "warning" ? AMBER : WHITE,
          });
        });
      }
      if (s.tableHeaders?.length && s.tableRows?.length) {
        const rows = [
          s.tableHeaders.map((h) => ({
            text: h,
            options: { bold: true, color: BG, fill: { color: GOLD }, fontSize: 9 },
          })),
          ...s.tableRows.slice(0, 8).map((r) =>
            r.cells.map((c) => ({
              text: c,
              options: { color: WHITE, fill: { color: SURFACE }, fontSize: 9 },
            }))
          ),
        ];
        slide.addTable(rows as any, {
          x: 0.6,
          y: 2.58,
          w: 8.8,
          border: { color: BORDER, pt: 0.5 },
          fontFace: "Arial",
          margin: 0.06,
        });
      }
    } else if (
      (s.type === "ranking" || s.type === "table") &&
      s.tableHeaders?.length &&
      s.tableRows?.length
    ) {
      const rows = [
        s.tableHeaders.map((h) => ({
          text: h,
          options: { bold: true, color: BG, fill: { color: GOLD }, fontSize: 9 },
        })),
        ...s.tableRows.slice(0, 11).map((r, rIdx) =>
          r.cells.map((c) => ({
            text: c,
            options: {
              color: WHITE,
              fill: { color: rIdx % 2 === 0 ? SURFACE : "101014" },
              fontSize: 8.5,
            },
          }))
        ),
      ];
      slide.addTable(rows as any, {
        x: 0.6,
        y: 1.5,
        w: 8.8,
        border: { color: BORDER, pt: 0.5 },
        fontFace: "Arial",
        margin: 0.06,
      });
    } else if ((s.type === "insights" || s.type === "closing") && s.bullets?.length) {
      s.bullets.slice(0, 7).forEach((b, idx) => {
        const y = 1.55 + idx * 0.56;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.6,
          y,
          w: 8.8,
          h: 0.46,
          fill: { color: SURFACE },
          line: { color: BORDER, width: 0.5 },
          rectRadius: 0.05,
        });
        slide.addText(b, {
          x: 0.8,
          y: y + 0.04,
          w: 8.4,
          h: 0.38,
          fontFace: "Arial",
          fontSize: 10.5,
          color: WHITE,
          valign: "middle",
        });
      });
    }

    // Footer
    slide.addText(`Grupo Lost Wind  ·  ${pres.periodLabel || ""}`, {
      x: 0.6,
      y: 5.28,
      w: 6,
      h: 0.22,
      fontFace: "Arial",
      fontSize: 8,
      color: "71717A",
    });
    slide.addText(`${i + 1} / ${pres.slides.length}`, {
      x: 8.4,
      y: 5.28,
      w: 1.0,
      h: 0.22,
      fontFace: "Arial",
      fontSize: 8,
      color: "71717A",
      align: "right",
    });

    if (s.notes) slide.addNotes(s.notes);
  }

  await pptx.writeFile({ fileName: `${safeFilename(pres.title)}.pptx` });
}

export function exportPresentationPdf(pres: ExecutivePresentation): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [297, 167], // 16:9 widescreen PDF
  });
  const W = 297;
  const H = 167;

  pres.slides.forEach((s, idx) => {
    if (idx > 0) doc.addPage([297, 167], "landscape");
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, W, H, "F");

    doc.setFillColor(s.type === "cover" || s.type === "closing" ? 249 : 227, s.type === "cover" || s.type === "closing" ? 225 : 30, s.type === "cover" || s.type === "closing" ? 0 : 36);
    doc.rect(0, 0, W, 2.5, "F");

    if (s.type === "cover") {
      doc.setTextColor(249, 225, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("GRUPO LOST WIND", 22, 52);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(30);
      doc.text(doc.splitTextToSize(s.title, 250), 22, 68);

      if (s.subtitle) {
        doc.setTextColor(161, 161, 170);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(12);
        doc.text(doc.splitTextToSize(s.subtitle, 240), 22, 98);
      }

      doc.setFontSize(10);
      doc.text(`${pres.periodLabel || ""}  ·  ${pres.author || "Gerente Geral"}`, 22, 145);
      return;
    }

    doc.setTextColor(249, 225, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    if (s.badge) doc.text(s.badge, 18, 14);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(19);
    doc.text(s.title, 18, 24);

    if (s.subtitle) {
      doc.setTextColor(161, 161, 170);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(s.subtitle, 18, 31);
    }

    if (s.type === "kpis" && s.metrics?.length) {
      const cols = 3;
      const cw = 84;
      const ch = 44;
      s.metrics.slice(0, 6).forEach((m, mi) => {
        const c = mi % cols;
        const r = Math.floor(mi / cols);
        const x = 18 + c * (cw + 4.5);
        const y = 44 + r * (ch + 7);
        doc.setFillColor(20, 20, 24);
        doc.setDrawColor(39, 39, 42);
        doc.roundedRect(x, y, cw, ch, 2, 2, "FD");
        doc.setTextColor(161, 161, 170);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.text(m.label.toUpperCase(), x + 6, y + 12);
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(17);
        doc.text(m.value, x + 6, y + 26);
        if (m.delta) {
          doc.setFontSize(9);
          doc.setTextColor(
            m.tone === "positive" ? 34 : m.tone === "danger" ? 239 : m.tone === "warning" ? 245 : 161,
            m.tone === "positive" ? 197 : m.tone === "danger" ? 68 : m.tone === "warning" ? 158 : 161,
            m.tone === "positive" ? 94 : m.tone === "danger" ? 68 : m.tone === "warning" ? 11 : 170
          );
          doc.text(m.delta, x + 6, y + 36);
        }
      });
    } else if (s.type === "chart" && s.chartData?.length) {
      const maxVal = Math.max(
        1,
        ...s.chartData.flatMap((d) => [d.value || 0, d.secondaryValue || 0])
      );
      if (s.chartKind === "horizontal") {
        const startY = 44;
        const rowH = Math.min(13, 102 / s.chartData.length);
        s.chartData.slice(0, 8).forEach((d, di) => {
          const y = startY + di * rowH;
          doc.setTextColor(228, 228, 231);
          doc.setFontSize(8.5);
          doc.text(d.label.slice(0, 26), 18, y + 6);
          const barW = Math.max(2, (d.value / maxVal) * 165);
          doc.setFillColor(249, 225, 0);
          doc.rect(76, y + 1.5, barW, rowH - 5, "F");
          doc.setTextColor(255, 255, 255);
          doc.text(formatEur(d.value), 278, y + 6, { align: "right" });
        });
      } else {
        const baseY = 136;
        const maxH = 82;
        const groupW = 246 / s.chartData.length;
        s.chartData.forEach((d, di) => {
          const gx = 24 + di * groupW;
          const h1 = Math.max(1, (d.value / maxVal) * maxH);
          doc.setFillColor(249, 225, 0);
          doc.rect(gx, baseY - h1, groupW * 0.36, h1, "F");
          if (d.secondaryValue !== undefined) {
            const h2 = Math.max(1, (d.secondaryValue / maxVal) * maxH);
            doc.setFillColor(227, 30, 36);
            doc.rect(gx + groupW * 0.4, baseY - h2, groupW * 0.36, h2, "F");
          }
          doc.setTextColor(161, 161, 170);
          doc.setFontSize(8);
          doc.text(d.label, gx + groupW * 0.38, baseY + 6, { align: "center" });
        });
      }
    } else if (s.tableHeaders?.length && s.tableRows?.length) {
      autoTable(doc, {
        startY: s.type === "cobrancas" && s.metrics?.length ? 64 : 42,
        head: [s.tableHeaders],
        body: s.tableRows.slice(0, 11).map((r) => r.cells),
        styles: {
          fillColor: [20, 20, 24],
          textColor: [244, 244, 245],
          lineColor: [39, 39, 42],
          lineWidth: 0.2,
          fontSize: 8.5,
          cellPadding: 2.8,
        },
        headStyles: {
          fillColor: [249, 225, 0],
          textColor: [9, 9, 11],
          fontStyle: "bold",
        },
        alternateRowStyles: {
          fillColor: [16, 16, 20],
        },
        margin: { left: 18, right: 18 },
      });

      if (s.type === "cobrancas" && s.metrics?.length) {
        const mw = 62;
        s.metrics.slice(0, 4).forEach((m, mi) => {
          const x = 18 + mi * (mw + 4.3);
          doc.setFillColor(20, 20, 24);
          doc.setDrawColor(39, 39, 42);
          doc.roundedRect(x, 38, mw, 20, 1.5, 1.5, "FD");
          doc.setTextColor(161, 161, 170);
          doc.setFontSize(7.5);
          doc.text(`${m.label} (${m.delta || ""})`, x + 4, 45);
          doc.setTextColor(255, 255, 255);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(12);
          doc.text(m.value, x + 4, 53);
        });
      }
    } else if (s.bullets?.length) {
      s.bullets.slice(0, 7).forEach((b, bi) => {
        const y = 44 + bi * 15;
        doc.setFillColor(20, 20, 24);
        doc.setDrawColor(39, 39, 42);
        doc.roundedRect(18, y, 261, 12, 1.5, 1.5, "FD");
        doc.setTextColor(244, 244, 245);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text(doc.splitTextToSize(b, 249)[0] || "", 24, y + 7.5);
      });
    }

    doc.setTextColor(113, 113, 122);
    doc.setFontSize(7.5);
    doc.text(`Grupo Lost Wind  ·  ${pres.periodLabel || ""}`, 18, H - 6);
    doc.text(`${idx + 1} / ${pres.slides.length}`, W - 18, H - 6, { align: "right" });
  });

  doc.save(`${safeFilename(pres.title)}.pdf`);
}
