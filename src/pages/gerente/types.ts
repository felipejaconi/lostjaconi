export interface GerentePeriod {
  startDate: string;
  endDate: string;
}

export interface GerenteKpis {
  vendasFechos: number;
  vendasDeltaPct: number | null;
  comprasArmazem: number;
  comprasDeltaPct: number | null;
  comprasFaturasStock: number;
  despesasFinanceiro: number;
  despesasDeltaPct: number | null;
  foodCostPct: number;
  foodCostDeltaPp: number | null;
  totalReceberAberto: number;
  totalReceberVencido: number;
  totalPagarAberto: number;
  totalPagarVencido: number;
  capitalStock: number;
  numPedidos: number;
  numPedidosDeltaPct: number | null;
  ticketMedioPedido: number;
  margemBrutaArmazem: number;
  ivaDebito: number;
  ivaCredito: number;
  difCaixaTotal: number;
  despesasCaixa: number;
  numLojasAtivas: number;
  totalLojas: number;
}

export interface GerenteStoreRow {
  id: string;
  name: string;
  managerName: string;
  isInternal: boolean;
  vendasFechos: number;
  vendasCompare: number;
  vendasDeltaPct: number | null;
  sysTotal: number;
  difCaixa: number;
  despesasCaixa: number;
  mb: number;
  dinheiro: number;
  mesa: number;
  uber: number;
  mbPct: number;
  dinheiroPct: number;
  mesaPct: number;
  uberPct: number;
  numFechos: number;
  comprasArmazem: number;
  comprasArmazemCompare: number;
  comprasDeltaPct: number | null;
  despesasFinanceiro: number;
  despesasFinanceiroCompare: number;
  foodCostPct: number;
  foodCostCompare: number;
  foodCostDeltaPp: number | null;
  numPedidos: number;
  numPedidosCompare: number;
  ticketMedio: number;
  receberAberto: number;
  receberVencido: number;
  numPedidosAbertos: number;
  maiorAtrasoDias: number;
  resultadoOperacional: number;
}

export interface GerenteMonthlyPoint {
  month: string;
  label: string;
  vendas: number;
  comprasArmazem: number;
  despesasFinanceiro: number;
  pedidos: number;
  foodCostPct: number;
}

export interface GerenteDailyPoint {
  date: string;
  label: string;
  vendas: number;
  comprasArmazem: number;
  despesasFinanceiro: number;
}

export interface GerenteProductRow {
  id: string;
  nome: string;
  categoria: string;
  unidade: string;
  quantidade: number;
  receitaLiquida: number;
  custoTotal: number;
  lucroBruto: number;
  margemPct: number;
  numLojas: number;
}

export interface GerenteSupplierRow {
  id: string;
  nome: string;
  total: number;
  pendente: number;
  vencido: number;
  numFaturas: number;
  origem: string;
}

export interface GerenteCostCenterRow {
  nome: string;
  total: number;
  pendente?: number;
  numFaturas: number;
}

export interface GerenteInsight {
  title: string;
  detail: string;
  tone: "positive" | "warning" | "danger" | "neutral";
}

export interface GerenteOverviewData {
  generatedAt: string;
  period: GerentePeriod;
  comparePeriod: GerentePeriod;
  kpis: GerenteKpis;
  compareKpis: {
    vendasFechos: number;
    comprasArmazem: number;
    despesasFinanceiro: number;
    foodCostPct: number;
    numPedidos: number;
  };
  paymentChannels: Array<{ name: string; value: number; pct: number }>;
  stores: GerenteStoreRow[];
  monthlySeries: GerenteMonthlyPoint[];
  dailySeries: GerenteDailyPoint[];
  rankings: {
    lojas: GerenteStoreRow[];
    produtos: GerenteProductRow[];
    fornecedores: GerenteSupplierRow[];
    centrosCusto: GerenteCostCenterRow[];
    contasAnalise: GerenteCostCenterRow[];
  };
  insights: GerenteInsight[];
}

export interface CobrancaOrder {
  id: number | string;
  lojaId: string;
  lojaNome: string;
  status: string;
  data: string;
  createdAt: string;
  diasAberto: number;
  faixa: "0-7" | "8-15" | "16-30" | "30+";
  numItens: number;
  subtotal: number;
  iva: number;
  totalComIva: number;
  observacoes: string;
}

export interface CobrancaStoreSummary {
  lojaId: string;
  lojaNome: string;
  email: string;
  managerName: string;
  phone: string;
  numPedidos: number;
  subtotal: number;
  iva: number;
  totalComIva: number;
  maiorAtrasoDias: number;
  pedidoMaisAntigo: string;
  urgencia: "critica" | "alta" | "media" | "normal";
  pedidos: CobrancaOrder[];
}

export interface GerenteCobrancasData {
  generatedAt: string;
  summary: {
    totalGeralAberto: number;
    totalVencido8Mais: number;
    totalCritico30Mais: number;
    numPedidosAbertos: number;
    numLojasDevedoras: number;
    recebidoUltimos30d: number;
  };
  aging: {
    atual_0_7: { label: string; valor: number; count: number };
    atraso_8_15: { label: string; valor: number; count: number };
    atraso_16_30: { label: string; valor: number; count: number };
    critico_30_mais: { label: string; valor: number; count: number };
  };
  resumoPorLoja: CobrancaStoreSummary[];
  pedidosAbertos: CobrancaOrder[];
  lojas: Array<{ id: string; name: string }>;
}

export interface SlideMetricItem {
  label: string;
  value: string;
  delta?: string;
  tone?: "neutral" | "positive" | "warning" | "danger";
}

export interface SlideRow {
  cells: string[];
}

export interface SlideBarItem {
  label: string;
  value: number;
  secondaryValue?: number;
}

export interface ExecutiveSlide {
  id: string;
  type: "cover" | "kpis" | "chart" | "ranking" | "cobrancas" | "table" | "insights" | "closing";
  title: string;
  subtitle?: string;
  badge?: string;
  metrics?: SlideMetricItem[];
  bullets?: string[];
  chartTitle?: string;
  chartKind?: "bar" | "comparison" | "horizontal";
  chartData?: SlideBarItem[];
  primaryLabel?: string;
  secondaryLabel?: string;
  tableHeaders?: string[];
  tableRows?: SlideRow[];
  notes?: string;
}

export interface ExecutivePresentation {
  id: string;
  title: string;
  subtitle?: string;
  periodLabel: string;
  startDate?: string;
  endDate?: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  slides: ExecutiveSlide[];
}

export function formatEur(val: number): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(val) ? val : 0);
}

export function formatEurCompact(val: number): string {
  const n = Number.isFinite(val) ? val : 0;
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M €`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k €`;
  return `${n.toFixed(0)} €`;
}

export function formatDatePt(dateStr: string): string {
  if (!dateStr) return "-";
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return clean;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDelta(pct: number | null | undefined, suffix = "%"): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return "—";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}${suffix}`;
}

export interface StoreGoal {
  lojaId: string;
  metaVendas: number;
  metaFoodCostPct: number;
  metaResultado: number;
  metaMaxAtrasoDias: number;
  observacao?: string;
}

export interface GerenteGoalsData {
  metasPorLoja: Record<string, StoreGoal>;
  metasPorMes: Record<string, Record<string, StoreGoal>>;
  updatedAt: string;
}

