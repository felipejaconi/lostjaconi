import {
  FATURAS_FINANCEIRO_TABLE,
  ensureLegacyFinancialRowsMigrated,
  normalizeFaturaFinanceiroRow,
} from "../lib/faturasFinanceiro";
import { isDemoPresentationUser } from "../lib/demoPresentation";
import {
  createPresentation,
  deletePresentation,
  listPresentations,
  updatePresentation,
} from "../lib/gerentePresentationsStore";
import { getGoalsState, saveStoreGoals } from "../lib/gerenteGoalsStore";

const MONTH_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const INTERNAL_STORE_NAMES = new Set([
  "consumo interno",
  "producao armazem",
  "produçao armazem",
  "producao cozinha",
  "produçao cozinha",
]);

function normalizeText(val: any): string {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function round1(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseDateRange(
  rawStart?: any,
  rawEnd?: any
): { startDate: string; endDate: string } {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const now = new Date();
  const defaultStart = toDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
  const defaultEnd = toDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 0));

  let startDate =
    typeof rawStart === "string" && dateRegex.test(rawStart)
      ? rawStart
      : defaultStart;
  let endDate =
    typeof rawEnd === "string" && dateRegex.test(rawEnd) ? rawEnd : defaultEnd;

  if (startDate > endDate) {
    const tmp = startDate;
    startDate = endDate;
    endDate = tmp;
  }
  return { startDate, endDate };
}

function getPreviousPeriod(startDate: string, endDate: string) {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const s = new Date(sy, sm - 1, sd);
  const e = new Date(ey, em - 1, ed);

  // If full calendar month, compare with previous calendar month
  const lastDayOfEndMonth = new Date(ey, em, 0).getDate();
  if (sy === ey && sm === em && sd === 1 && ed === lastDayOfEndMonth) {
    const prevStart = new Date(sy, sm - 2, 1);
    const prevEnd = new Date(sy, sm - 1, 0);
    return {
      startDate: toDateStr(prevStart),
      endDate: toDateStr(prevEnd),
    };
  }

  const diffDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
  const prevEnd = new Date(s.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (diffDays - 1) * 86400000);
  return {
    startDate: toDateStr(prevStart),
    endDate: toDateStr(prevEnd),
  };
}

function computeOrderAmounts(order: any): {
  subtotal: number;
  iva: number;
  totalComIva: number;
  custoBase: number;
} {
  const items = Array.isArray(order?.pedido_itens) ? order.pedido_itens : [];
  let subtotal = 0;
  let iva = 0;
  let custoBase = 0;

  for (const item of items) {
    const qty = Number(item?.quantidade || 0);
    const preco = Number(item?.preco_unitario || 0);
    const liq = qty * preco;
    const prod = Array.isArray(item?.produto) ? item.produto[0] : item?.produto;
    const ivaPerc =
      item?.iva !== undefined && item?.iva !== null
        ? Number(item.iva)
        : prod?.iva !== undefined && prod?.iva !== null
        ? Number(prod.iva)
        : 23;
    const fator = Number(prod?.fator_conversao_venda || 1);
    const custo = Number(prod?.preco_custo || 0);

    subtotal += liq;
    iva += liq * (ivaPerc / 100);
    custoBase += qty * fator * custo;
  }

  let totalComIva = subtotal + iva;
  if (totalComIva <= 0 && Number(order?.total || 0) > 0) {
    const stored = Number(order.total);
    subtotal = stored;
    iva = stored * 0.23;
    totalComIva = stored * 1.23;
  }

  return {
    subtotal: round2(subtotal),
    iva: round2(iva),
    totalComIva: round2(totalComIva),
    custoBase: round2(custoBase),
  };
}

function pctDelta(curr: number, prev: number): number | null {
  if (!Number.isFinite(prev) || Math.abs(prev) < 0.01) {
    return curr > 0 ? null : 0;
  }
  return round1(((curr - prev) / Math.abs(prev)) * 100);
}

function formatEurPlain(n: number): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n || 0);
}

async function fetchAllPaginated(
  queryFactory: (from: number, to: number) => any,
  pageSize = 1000,
  maxPages = 15
): Promise<any[]> {
  const all: any[] = [];
  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await queryFactory(from, to);
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") return [];
      throw error;
    }
    const rows = Array.isArray(data) ? data : [];
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

async function fetchReferenceMaps(supabase: any, cache: any) {
  const refCacheKey = "gerente_ref_maps_v1";
  const cached = cache?.get(refCacheKey);
  if (cached) return cached;

  const [prodsRes, catsRes, fornsRes] = await Promise.all([
    supabase
      .from("produtos")
      .select("id, nome, preco_custo, fator_conversao_venda, iva, unidade_venda, stock_armazem, categoria_id"),
    supabase.from("categorias").select("id, nome"),
    supabase.from("fornecedores").select("id, nome, contribuinte"),
  ]);

  const catMap = new Map<string, string>();
  for (const c of catsRes.data || []) {
    catMap.set(String(c.id), c.nome || "Sem categoria");
  }

  const produtosList = prodsRes.data || [];
  const produtoMap = new Map<string, any>();
  for (const p of produtosList) {
    produtoMap.set(String(p.id), {
      ...p,
      categorias: { nome: catMap.get(String(p.categoria_id)) || "Sem categoria" },
    });
  }

  const fornecedorMap = new Map<string, any>();
  for (const f of fornsRes.data || []) {
    fornecedorMap.set(String(f.id), {
      id: f.id,
      nome: f.nome,
      contribuinte: f.contribuinte,
    });
  }

  const result = { produtoMap, fornecedorMap, produtosList };
  if (cache) cache.set(refCacheKey, result, 120);
  return result;
}

async function fetchPedidoItemsMap(
  supabase: any,
  pedidoIds: Array<string | number>,
  produtoMap: Map<string, any>
): Promise<Map<string, any[]>> {
  const uniqueIds = Array.from(
    new Set(pedidoIds.filter((id) => id !== null && id !== undefined && id !== "").map(String))
  );
  const itemsByPedido = new Map<string, any[]>();
  if (uniqueIds.length === 0) return itemsByPedido;

  const CHUNK_SIZE = 150;
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    chunks.push(uniqueIds.slice(i, i + CHUNK_SIZE));
  }

  // Execute up to 3 chunks concurrently to stay fast without spiking Postgres CPU
  const CONCURRENCY = 3;
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const batch = chunks.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (chunk) => {
        const rows = await fetchAllPaginated(
          (from, to) =>
            supabase
              .from("pedido_itens")
              .select("pedido_id, produto_id, quantidade, preco_unitario")
              .in("pedido_id", chunk)
              .range(from, to),
          1000,
          10
        );
        for (const it of rows) {
          const pid = String(it.pedido_id);
          if (!itemsByPedido.has(pid)) itemsByPedido.set(pid, []);
          itemsByPedido.get(pid)!.push({
            ...it,
            produto: produtoMap.get(String(it.produto_id)) || null,
          });
        }
      })
    );
  }

  return itemsByPedido;
}

async function fetchAllFaturasFinanceiro(
  supabase: any,
  tableReady: boolean,
  startDate?: string,
  endDate?: string
): Promise<any[]> {
  if (tableReady) {
    const rows = await fetchAllPaginated((from, to) => {
      let q = supabase
        .from(FATURAS_FINANCEIRO_TABLE)
        .select(
          "id, empresa, centro_custo, conta_analise, loja_id, fornecedor_id, numero_fatura, data_emissao, data_vencimento, valor_liquido, valor_iva, valor_total, valor_pendente, status_pagamento"
        )
        .range(from, to);
      if (startDate) q = q.gte("data_emissao", startDate);
      if (endDate) q = q.lte("data_emissao", endDate);
      return q;
    });
    return rows.map(normalizeFaturaFinanceiroRow);
  }

  const rows = await fetchAllPaginated((from, to) => {
    let q = supabase
      .from("faturas")
      .select(
        "id, fornecedor_id, numero_fatura, data_emissao, data_vencimento, valor_liquido, valor_iva, valor_total, valor_pendente, status_pagamento, descrição"
      )
      .eq("tipo", "compra_financeiro")
      .range(from, to);
    if (startDate) q = q.gte("data_emissao", startDate);
    if (endDate) q = q.lte("data_emissao", endDate);
    return q;
  });
  return rows.map(normalizeFaturaFinanceiroRow);
}

export function setupGerenteRoutes({ app, supabase, authenticateToken, cache }: any) {
  const ensureGerenteOrAdmin = (req: any, res: any) => {
    if (!["gerente", "admin"].includes(req.user?.role)) {
      res.status(403).json({ error: "Acesso exclusivo ao Gerente Geral." });
      return false;
    }
    return true;
  };

  // --- 1. VISÃO EXECUTIVA + COMPARAÇÕES + RANKINGS ---
  app.get("/api/gerente/overview", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;

    try {
      const period = parseDateRange(req.query.startDate, req.query.endDate);
      const comparePeriod =
        req.query.compareStart && req.query.compareEnd
          ? parseDateRange(req.query.compareStart, req.query.compareEnd)
          : getPreviousPeriod(period.startDate, period.endDate);

      const cacheKey = `gerente_overview_${period.startDate}_${period.endDate}_${comparePeriod.startDate}_${comparePeriod.endDate}`;
      const cached = cache?.get(cacheKey);
      if (cached) return res.json(cached);

      // Determine 6-month trend window ending at period.endDate's month
      const [endY, endM] = period.endDate.split("-").map(Number);
      const trendStartDate = toDateStr(new Date(endY, endM - 6, 1));
      const trendEndDate = toDateStr(new Date(endY, endM, 0));

      const minStart = [period.startDate, comparePeriod.startDate, trendStartDate].sort()[0];
      const maxEnd = [period.endDate, comparePeriod.endDate, trendEndDate].sort()[2];

      const startIso = `${minStart}T00:00:00.000Z`;
      const endIso = `${maxEnd}T23:59:59.999Z`;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const tableReady = await ensureLegacyFinancialRowsMigrated(supabase);

      // Stage 1: Lightweight flat queries in parallel (zero nested PostgREST joins!)
      const [
        refMaps,
        usersRes,
        fechosRows,
        pedidosFlatRows,
        openPedidosFlatRows,
        faturasStockFlatRows,
        finFaturasPeriodFlatRows,
        allUnpaidFinRows,
      ] = await Promise.all([
        fetchReferenceMaps(supabase, cache),
        supabase
          .from("users")
          .select("id, name, email, role, manager_name, phone, address")
          .eq("role", "loja")
          .order("name"),
        fetchAllPaginated((from, to) =>
          supabase
            .from("fechos_caixa")
            .select(
              "id, loja_id, data, sys_total, real_total, real_mb, real_dinheiro, real_mesa, real_uber, despesas, dif_sis_apre"
            )
            .gte("data", minStart)
            .lte("data", maxEnd)
            .range(from, to)
        ),
        fetchAllPaginated((from, to) =>
          supabase
            .from("pedidos")
            .select("id, user_id, status, total, created_at")
            .gte("created_at", startIso)
            .lte("created_at", endIso)
            .range(from, to)
        ),
        fetchAllPaginated((from, to) =>
          supabase
            .from("pedidos")
            .select("id, user_id, status, total, created_at")
            .in("status", ["pronto", "entregue"])
            .range(from, to)
        ),
        fetchAllPaginated((from, to) =>
          supabase
            .from("faturas")
            .select(
              "id, fornecedor_id, tipo, valor_total, valor_iva, valor_pendente, status_pagamento, data_emissao, data_vencimento"
            )
            .in("tipo", ["compra", "entrada_stock"])
            .gte("data_emissao", minStart)
            .lte("data_emissao", maxEnd)
            .range(from, to)
        ),
        fetchAllFaturasFinanceiro(supabase, tableReady, minStart, maxEnd),
        fetchAllPaginated((from, to) => {
          if (tableReady) {
            return supabase
              .from(FATURAS_FINANCEIRO_TABLE)
              .select("id, valor_pendente, valor_total, data_vencimento, data_emissao, status_pagamento")
              .in("status_pagamento", ["pendente", "parcial"])
              .lte("data_emissao", period.endDate)
              .range(from, to);
          }
          return supabase
            .from("faturas")
            .select("id, valor_pendente, valor_total, data_vencimento, data_emissao, status_pagamento")
            .eq("tipo", "compra_financeiro")
            .in("status_pagamento", ["pendente", "parcial"])
            .lte("data_emissao", period.endDate)
            .range(from, to);
        }),
      ]);

      const { produtoMap, fornecedorMap, produtosList } = refMaps;

      // Stage 2: Fetch pedido_itens flat ONLY for relevant pedidos (selected period, compare period, and open receivables)
      const isDateIn = (dateStr: string | null | undefined, r: { startDate: string; endDate: string }) => {
        if (!dateStr) return false;
        const d = String(dateStr).slice(0, 10);
        return d >= r.startDate && d <= r.endDate;
      };

      const itemPedidoIds: Array<string | number> = [];
      for (const p of pedidosFlatRows) {
        const st = String(p.status || "").toLowerCase();
        if (!["pronto", "entregue", "concluido"].includes(st)) continue;
        const ds = String(p.created_at || "").slice(0, 10);
        if (isDateIn(ds, period) || isDateIn(ds, comparePeriod)) {
          itemPedidoIds.push(p.id);
        }
      }
      for (const p of openPedidosFlatRows) {
        itemPedidoIds.push(p.id);
      }

      const itemsByPedido = await fetchPedidoItemsMap(supabase, itemPedidoIds, produtoMap);

      const pedidosRows = pedidosFlatRows.map((p: any) => ({
        ...p,
        pedido_itens: itemsByPedido.get(String(p.id)) || [],
      }));
      const openPedidosRows = openPedidosFlatRows.map((p: any) => ({
        ...p,
        pedido_itens: itemsByPedido.get(String(p.id)) || [],
      }));
      const faturasStockRows = faturasStockFlatRows.map((f: any) => ({
        ...f,
        fornecedor: fornecedorMap.get(String(f.fornecedor_id)) || null,
      }));
      const finFaturasPeriodRows = finFaturasPeriodFlatRows.map((f: any) => ({
        ...f,
        fornecedor: fornecedorMap.get(String(f.fornecedor_id)) || null,
      }));
      const produtosRes = { data: produtosList };

      const storeUsers = (usersRes.data || []).filter((u: any) => !isDemoPresentationUser(u));
      const storeById = new Map<string, any>();
      const storeByNormName = new Map<string, any>();

      for (const s of storeUsers) {
        storeById.set(String(s.id), s);
        storeByNormName.set(normalizeText(s.name), s);
      }

      const resolveStoreIdForInvoice = (f: any): string | null => {
        if (f.loja_id && storeById.has(String(f.loja_id))) {
          return String(f.loja_id);
        }
        const ccNorm = normalizeText(f.centro_custo);
        if (ccNorm && storeByNormName.has(ccNorm)) {
          return String(storeByNormName.get(ccNorm).id);
        }
        return null;
      };

      const isInRange = (dateStr: string | null | undefined, r: { startDate: string; endDate: string }) => {
        if (!dateStr) return false;
        const d = String(dateStr).slice(0, 10);
        return d >= r.startDate && d <= r.endDate;
      };

      // Initialize per-store accumulator
      const storeStats = new Map<string, any>();
      for (const s of storeUsers) {
        storeStats.set(String(s.id), {
          id: String(s.id),
          name: s.name || "Loja",
          managerName: s.manager_name || "",
          isInternal: INTERNAL_STORE_NAMES.has(normalizeText(s.name)),
          vendasFechos: 0,
          vendasCompare: 0,
          sysTotal: 0,
          difCaixa: 0,
          despesasCaixa: 0,
          mb: 0,
          dinheiro: 0,
          mesa: 0,
          uber: 0,
          numFechos: 0,
          comprasArmazem: 0,
          comprasArmazemCompare: 0,
          custoBasePedidos: 0,
          ivaPedidos: 0,
          despesasFinanceiro: 0,
          despesasFinanceiroCompare: 0,
          numPedidos: 0,
          numPedidosCompare: 0,
          receberAberto: 0,
          receberVencido: 0,
          numPedidosAbertos: 0,
          maiorAtrasoDias: 0,
        });
      }

      // Monthly series init (6 months)
      const monthlyMap = new Map<string, any>();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(endY, endM - 1 - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        monthlyMap.set(key, {
          month: key,
          label: `${MONTH_SHORT[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`,
          vendas: 0,
          comprasArmazem: 0,
          despesasFinanceiro: 0,
          pedidos: 0,
          foodCostPct: 0,
        });
      }

      // Daily series init for selected period
      const dailyMap = new Map<string, any>();
      {
        const [sy, sm, sd] = period.startDate.split("-").map(Number);
        const [ey, em, ed] = period.endDate.split("-").map(Number);
        const cur = new Date(sy, sm - 1, sd);
        const endD = new Date(ey, em - 1, ed);
        let guard = 0;
        while (cur <= endD && guard < 185) {
          const ds = toDateStr(cur);
          dailyMap.set(ds, {
            date: ds,
            label: `${String(cur.getDate()).padStart(2, "0")}/${String(cur.getMonth() + 1).padStart(2, "0")}`,
            vendas: 0,
            comprasArmazem: 0,
            despesasFinanceiro: 0,
          });
          cur.setDate(cur.getDate() + 1);
          guard++;
        }
      }

      // Aggregate fechos_caixa
      let vendasCurr = 0;
      let vendasPrev = 0;
      let difCaixaCurr = 0;
      let despesasCaixaCurr = 0;
      let totalMb = 0;
      let totalDinheiro = 0;
      let totalMesa = 0;
      let totalUber = 0;

      for (const f of fechosRows) {
        const dateStr = String(f.data || "").slice(0, 10);
        const monthKey = dateStr.slice(0, 7);
        const realTotal = Number(f.real_total || 0);
        const store = storeStats.get(String(f.loja_id));

        if (monthlyMap.has(monthKey)) {
          monthlyMap.get(monthKey).vendas += realTotal;
        }

        if (isInRange(dateStr, period)) {
          vendasCurr += realTotal;
          difCaixaCurr += Number(f.dif_sis_apre || 0);
          despesasCaixaCurr += Number(f.despesas || 0);
          totalMb += Number(f.real_mb || 0);
          totalDinheiro += Number(f.real_dinheiro || 0);
          totalMesa += Number(f.real_mesa || 0);
          totalUber += Number(f.real_uber || 0);

          if (dailyMap.has(dateStr)) {
            dailyMap.get(dateStr).vendas += realTotal;
          }
          if (store) {
            store.vendasFechos += realTotal;
            store.sysTotal += Number(f.sys_total || 0);
            store.difCaixa += Number(f.dif_sis_apre || 0);
            store.despesasCaixa += Number(f.despesas || 0);
            store.mb += Number(f.real_mb || 0);
            store.dinheiro += Number(f.real_dinheiro || 0);
            store.mesa += Number(f.real_mesa || 0);
            store.uber += Number(f.real_uber || 0);
            store.numFechos += 1;
          }
        }

        if (isInRange(dateStr, comparePeriod)) {
          vendasPrev += realTotal;
          if (store) store.vendasCompare += realTotal;
        }
      }

      // Aggregate pedidos (warehouse purchases by stores) + product ranking
      let comprasCurr = 0;
      let comprasPrev = 0;
      let cmvArmazemCurr = 0;
      let ivaDebitoCurr = 0;
      let numPedidosCurr = 0;
      let numPedidosPrev = 0;

      const productMap = new Map<string, any>();

      for (const p of pedidosRows) {
        const st = String(p.status || "").toLowerCase();
        if (!["pronto", "entregue", "concluido"].includes(st)) continue;

        const dateStr = String(p.created_at || "").slice(0, 10);
        const monthKey = dateStr.slice(0, 7);
        const amounts = computeOrderAmounts(p);
        const store = storeStats.get(String(p.user_id));

        if (monthlyMap.has(monthKey)) {
          const m = monthlyMap.get(monthKey);
          m.comprasArmazem += amounts.totalComIva;
          m.pedidos += 1;
        }

        if (isInRange(dateStr, period)) {
          comprasCurr += amounts.totalComIva;
          cmvArmazemCurr += amounts.custoBase;
          ivaDebitoCurr += amounts.iva;
          numPedidosCurr += 1;

          if (dailyMap.has(dateStr)) {
            dailyMap.get(dateStr).comprasArmazem += amounts.totalComIva;
          }
          if (store) {
            store.comprasArmazem += amounts.totalComIva;
            store.custoBasePedidos += amounts.custoBase;
            store.ivaPedidos += amounts.iva;
            store.numPedidos += 1;
          }

          // Product ranking for selected period
          const items = Array.isArray(p.pedido_itens) ? p.pedido_itens : [];
          for (const it of items) {
            const prod = Array.isArray(it?.produto) ? it.produto[0] : it?.produto;
            const pid = String(it?.produto_id || prod?.id || prod?.nome || "");
            if (!pid) continue;
            const qty = Number(it?.quantidade || 0);
            const preco = Number(it?.preco_unitario || 0);
            const liq = qty * preco;
            const fator = Number(prod?.fator_conversao_venda || 1);
            const custo = Number(prod?.preco_custo || 0) * qty * fator;

            if (!productMap.has(pid)) {
              const cat = Array.isArray(prod?.categorias)
                ? prod.categorias[0]?.nome
                : prod?.categorias?.nome;
              productMap.set(pid, {
                id: pid,
                nome: prod?.nome || "Produto",
                categoria: cat || "Sem categoria",
                unidade: prod?.unidade_venda || "un",
                quantidade: 0,
                receitaLiquida: 0,
                custoTotal: 0,
                lucroBruto: 0,
                margemPct: 0,
                lojas: new Set<string>(),
              });
            }
            const entry = productMap.get(pid);
            entry.quantidade += qty;
            entry.receitaLiquida += liq;
            entry.custoTotal += custo;
            if (p.user_id) entry.lojas.add(String(p.user_id));
          }
        }

        if (isInRange(dateStr, comparePeriod)) {
          comprasPrev += amounts.totalComIva;
          numPedidosPrev += 1;
          if (store) {
            store.comprasArmazemCompare += amounts.totalComIva;
            store.numPedidosCompare += 1;
          }
        }
      }

      // Open receivables across all time (real open balances from stores)
      let totalReceberAberto = 0;
      let totalReceberVencido = 0;
      for (const p of openPedidosRows) {
        const amounts = computeOrderAmounts(p);
        totalReceberAberto += amounts.totalComIva;
        const dt = p.created_at ? new Date(p.created_at) : null;
        const days = dt
          ? Math.max(0, Math.floor((today.getTime() - dt.getTime()) / 86400000))
          : 0;
        if (days > 0) totalReceberVencido += amounts.totalComIva;
        const store = storeStats.get(String(p.user_id));
        if (store) {
          store.receberAberto += amounts.totalComIva;
          if (days > 0) store.receberVencido += amounts.totalComIva;
          store.numPedidosAbertos += 1;
          if (days > store.maiorAtrasoDias) store.maiorAtrasoDias = days;
        }
      }

      // Financial invoices (despesas / compras financeiras) + Suppliers + Cost Centers + Accounts
      let despesasFinCurr = 0;
      let despesasFinPrev = 0;
      let ivaCreditoCurr = 0;

      const supplierMap = new Map<string, any>();
      const ccMap = new Map<string, any>();
      const contaMap = new Map<string, any>();

      const addSupplier = (f: any, source: "financeiro" | "stock") => {
        const supName = String(f.fornecedor?.nome || "Sem fornecedor").trim();
        const supKey = String(f.fornecedor?.id || normalizeText(supName) || "sem");
        if (!supplierMap.has(supKey)) {
          supplierMap.set(supKey, {
            id: supKey,
            nome: supName,
            total: 0,
            pendente: 0,
            vencido: 0,
            numFaturas: 0,
            origem: source === "stock" ? "Armazém" : "Financeiro",
          });
        }
        const entry = supplierMap.get(supKey);
        const valTotal = Number(f.valor_total || 0);
        const pend =
          f.status_pagamento === "pago"
            ? 0
            : Number(f.valor_pendente ?? f.valor_total ?? 0);
        entry.total += valTotal;
        entry.pendente += pend;
        entry.numFaturas += 1;
        if (source === "stock" && entry.origem === "Financeiro") {
          entry.origem = "Misto";
        }
        const venc = f.data_vencimento || f.data_emissao;
        if (pend > 0 && venc && new Date(venc) < today) {
          entry.vencido += pend;
        }
      };

      for (const f of finFaturasPeriodRows) {
        const dateStr = String(f.data_emissao || "").slice(0, 10);
        const monthKey = dateStr.slice(0, 7);
        const valTotal = Number(f.valor_total || 0);
        const resolvedStoreId = resolveStoreIdForInvoice(f);

        if (monthlyMap.has(monthKey)) {
          monthlyMap.get(monthKey).despesasFinanceiro += valTotal;
        }

        if (isInRange(dateStr, period)) {
          despesasFinCurr += valTotal;
          ivaCreditoCurr += Number(f.valor_iva || 0);

          if (dailyMap.has(dateStr)) {
            dailyMap.get(dateStr).despesasFinanceiro += valTotal;
          }

          if (resolvedStoreId && storeStats.has(resolvedStoreId)) {
            storeStats.get(resolvedStoreId).despesasFinanceiro += valTotal;
          }

          addSupplier(f, "financeiro");

          const ccName = String(
            f.centro_custo || (resolvedStoreId ? storeById.get(resolvedStoreId)?.name : "") || "NÃO CLASSIFICADO"
          )
            .trim()
            .toUpperCase();
          if (!ccMap.has(ccName)) {
            ccMap.set(ccName, { nome: ccName, total: 0, pendente: 0, numFaturas: 0 });
          }
          const ccEntry = ccMap.get(ccName);
          ccEntry.total += valTotal;
          ccEntry.pendente += f.status_pagamento === "pago" ? 0 : Number(f.valor_pendente ?? f.valor_total ?? 0);
          ccEntry.numFaturas += 1;

          const contaName = String(f.conta_analise || "NÃO CLASSIFICADA")
            .trim()
            .toUpperCase();
          if (!contaMap.has(contaName)) {
            contaMap.set(contaName, { nome: contaName, total: 0, numFaturas: 0 });
          }
          const contaEntry = contaMap.get(contaName);
          contaEntry.total += valTotal;
          contaEntry.numFaturas += 1;
        }

        if (isInRange(dateStr, comparePeriod)) {
          despesasFinPrev += valTotal;
          if (resolvedStoreId && storeStats.has(resolvedStoreId)) {
            storeStats.get(resolvedStoreId).despesasFinanceiroCompare += valTotal;
          }
        }
      }

      // Also include stock purchase invoices in supplier ranking for selected period
      let comprasFaturasStockCurr = 0;
      for (const f of faturasStockRows) {
        const dateStr = String(f.data_emissao || "").slice(0, 10);
        if (isInRange(dateStr, period)) {
          comprasFaturasStockCurr += Number(f.valor_total || 0);
          ivaCreditoCurr += Number(f.valor_iva || 0);
          addSupplier(f, "stock");
        }
      }

      // Payables (open/overdue up to period.endDate)
      let totalPagarAberto = 0;
      let totalPagarVencido = 0;
      for (const f of allUnpaidFinRows) {
        const pend = Number(f.valor_pendente ?? f.valor_total ?? 0);
        if (pend <= 0) continue;
        totalPagarAberto += pend;
        const venc = f.data_vencimento || f.data_emissao;
        if (venc && new Date(venc) < today) {
          totalPagarVencido += pend;
        }
      }

      const capitalStock = (produtosRes.data || []).reduce(
        (acc: number, p: any) => acc + Number(p.stock_armazem || 0) * Number(p.preco_custo || 0),
        0
      );

      // Finalize store ranking
      const stores = Array.from(storeStats.values())
        .map((s) => {
          const foodCostPct = s.vendasFechos > 0 ? (s.comprasArmazem / s.vendasFechos) * 100 : 0;
          const foodCostCompare =
            s.vendasCompare > 0 ? (s.comprasArmazemCompare / s.vendasCompare) * 100 : 0;
          const vendasDeltaPct = pctDelta(s.vendasFechos, s.vendasCompare);
          const comprasDeltaPct = pctDelta(s.comprasArmazem, s.comprasArmazemCompare);
          const totalPag = s.mb + s.dinheiro + s.mesa + s.uber;
          return {
            id: s.id,
            name: s.name,
            managerName: s.managerName,
            isInternal: s.isInternal,
            vendasFechos: round2(s.vendasFechos),
            vendasCompare: round2(s.vendasCompare),
            vendasDeltaPct,
            sysTotal: round2(s.sysTotal),
            difCaixa: round2(s.difCaixa),
            despesasCaixa: round2(s.despesasCaixa),
            mb: round2(s.mb),
            dinheiro: round2(s.dinheiro),
            mesa: round2(s.mesa),
            uber: round2(s.uber),
            mbPct: totalPag > 0 ? round1((s.mb / totalPag) * 100) : 0,
            dinheiroPct: totalPag > 0 ? round1((s.dinheiro / totalPag) * 100) : 0,
            mesaPct: totalPag > 0 ? round1((s.mesa / totalPag) * 100) : 0,
            uberPct: totalPag > 0 ? round1((s.uber / totalPag) * 100) : 0,
            numFechos: s.numFechos,
            comprasArmazem: round2(s.comprasArmazem),
            comprasArmazemCompare: round2(s.comprasArmazemCompare),
            comprasDeltaPct,
            despesasFinanceiro: round2(s.despesasFinanceiro),
            despesasFinanceiroCompare: round2(s.despesasFinanceiroCompare),
            foodCostPct: round1(foodCostPct),
            foodCostCompare: round1(foodCostCompare),
            foodCostDeltaPp:
              s.vendasCompare > 0 && s.vendasFechos > 0
                ? round1(foodCostPct - foodCostCompare)
                : null,
            numPedidos: s.numPedidos,
            numPedidosCompare: s.numPedidosCompare,
            ticketMedio: s.numPedidos > 0 ? round2(s.comprasArmazem / s.numPedidos) : 0,
            receberAberto: round2(s.receberAberto),
            receberVencido: round2(s.receberVencido),
            numPedidosAbertos: s.numPedidosAbertos,
            maiorAtrasoDias: s.maiorAtrasoDias,
            resultadoOperacional: round2(
              s.vendasFechos - s.comprasArmazem - s.despesasFinanceiro
            ),
          };
        })
        .sort((a, b) => b.vendasFechos - a.vendasFechos || b.comprasArmazem - a.comprasArmazem);

      const commercialStores = stores.filter((s) => !s.isInternal);
      const totalVendasCom = commercialStores.reduce((acc, s) => acc + s.vendasFechos, 0);
      const totalComprasCom = commercialStores.reduce((acc, s) => acc + s.comprasArmazem, 0);
      const foodCostGlobal =
        vendasCurr > 0
          ? round1((totalComprasCom / (totalVendasCom || vendasCurr)) * 100)
          : 0;
      const foodCostPrev = vendasPrev > 0 ? round1((comprasPrev / vendasPrev) * 100) : 0;

      const monthlySeries = Array.from(monthlyMap.values()).map((m) => ({
        ...m,
        vendas: round2(m.vendas),
        comprasArmazem: round2(m.comprasArmazem),
        despesasFinanceiro: round2(m.despesasFinanceiro),
        foodCostPct: m.vendas > 0 ? round1((m.comprasArmazem / m.vendas) * 100) : 0,
      }));

      const dailySeries = Array.from(dailyMap.values()).map((d) => ({
        ...d,
        vendas: round2(d.vendas),
        comprasArmazem: round2(d.comprasArmazem),
        despesasFinanceiro: round2(d.despesasFinanceiro),
      }));

      const produtos = Array.from(productMap.values())
        .map((p) => {
          const lucro = p.receitaLiquida - p.custoTotal;
          return {
            id: p.id,
            nome: p.nome,
            categoria: p.categoria,
            unidade: p.unidade,
            quantidade: round2(p.quantidade),
            receitaLiquida: round2(p.receitaLiquida),
            custoTotal: round2(p.custoTotal),
            lucroBruto: round2(lucro),
            margemPct: p.receitaLiquida > 0 ? round1((lucro / p.receitaLiquida) * 100) : 0,
            numLojas: p.lojas.size,
          };
        })
        .sort((a, b) => b.receitaLiquida - a.receitaLiquida)
        .slice(0, 120);

      const fornecedores = Array.from(supplierMap.values())
        .map((s) => ({
          ...s,
          total: round2(s.total),
          pendente: round2(s.pendente),
          vencido: round2(s.vencido),
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 120);

      const centrosCusto = Array.from(ccMap.values())
        .map((c) => ({
          ...c,
          total: round2(c.total),
          pendente: round2(c.pendente),
        }))
        .sort((a, b) => b.total - a.total);

      const contasAnalise = Array.from(contaMap.values())
        .map((c) => ({
          ...c,
          total: round2(c.total),
        }))
        .sort((a, b) => b.total - a.total);

      // Auto-computed Executive Insights (strictly grounded in real DB values)
      const insights: Array<{
        title: string;
        detail: string;
        tone: "positive" | "warning" | "danger" | "neutral";
      }> = [];

      const topSalesStore = commercialStores.find((s) => s.vendasFechos > 0);
      if (topSalesStore) {
        const share =
          totalVendasCom > 0
            ? round1((topSalesStore.vendasFechos / totalVendasCom) * 100)
            : 0;
        insights.push({
          title: `Líder de faturação: ${topSalesStore.name}`,
          detail: `${formatEurPlain(topSalesStore.vendasFechos)} (${share}% das vendas das lojas comerciais) com food cost de ${topSalesStore.foodCostPct}%.`,
          tone: "positive",
        });
      }

      const highFoodCostStores = commercialStores
        .filter((s) => s.vendasFechos >= 1000 && s.foodCostPct > 0)
        .sort((a, b) => b.foodCostPct - a.foodCostPct);
      if (highFoodCostStores.length > 0 && highFoodCostStores[0].foodCostPct >= 35) {
        const s = highFoodCostStores[0];
        insights.push({
          title: `Atenção ao Food Cost: ${s.name}`,
          detail: `Compras no armazém representam ${s.foodCostPct}% das vendas (${formatEurPlain(s.comprasArmazem)} vs ${formatEurPlain(s.vendasFechos)}).`,
          tone: s.foodCostPct >= 45 ? "danger" : "warning",
        });
      }

      const biggestDebtor = [...stores]
        .filter((s) => s.receberAberto > 0)
        .sort((a, b) => b.receberAberto - a.receberAberto)[0];
      if (biggestDebtor) {
        insights.push({
          title: `Maior cobrança pendente: ${biggestDebtor.name}`,
          detail: `${formatEurPlain(biggestDebtor.receberAberto)} em ${biggestDebtor.numPedidosAbertos} pedido(s) em aberto (atraso máximo de ${biggestDebtor.maiorAtrasoDias} dias).`,
          tone: biggestDebtor.maiorAtrasoDias >= 15 ? "danger" : "warning",
        });
      }

      const growthCandidate = [...commercialStores]
        .filter((s) => s.vendasCompare >= 500 && s.vendasDeltaPct !== null)
        .sort((a, b) => (b.vendasDeltaPct || 0) - (a.vendasDeltaPct || 0))[0];
      if (growthCandidate && growthCandidate.vendasDeltaPct !== null) {
        insights.push({
          title:
            growthCandidate.vendasDeltaPct >= 0
              ? `Maior evolução: ${growthCandidate.name}`
              : `Menor retração: ${growthCandidate.name}`,
          detail: `Variação de ${growthCandidate.vendasDeltaPct > 0 ? "+" : ""}${growthCandidate.vendasDeltaPct}% face ao período comparativo (${formatEurPlain(growthCandidate.vendasCompare)} → ${formatEurPlain(growthCandidate.vendasFechos)}).`,
          tone: growthCandidate.vendasDeltaPct >= 0 ? "positive" : "warning",
        });
      }

      const totalFornecedores = fornecedores.reduce((acc, f) => acc + f.total, 0);
      if (fornecedores[0] && totalFornecedores > 0) {
        const topSup = fornecedores[0];
        const share = round1((topSup.total / totalFornecedores) * 100);
        insights.push({
          title: `Principal fornecedor: ${topSup.nome}`,
          detail: `${formatEurPlain(topSup.total)} no período (${share}% do total faturado por fornecedores).`,
          tone: "neutral",
        });
      }

      if (Math.abs(difCaixaCurr) >= 50) {
        insights.push({
          title: `Diferença acumulada de caixa`,
          detail: `Saldo de ${formatEurPlain(difCaixaCurr)} entre o valor real apresentado e o sistema nos fechos do período.`,
          tone: difCaixaCurr < 0 ? "warning" : "neutral",
        });
      }

      const totalPagamentos = totalMb + totalDinheiro + totalMesa + totalUber;
      const paymentChannels = [
        { name: "Multibanco", value: round2(totalMb), pct: totalPagamentos > 0 ? round1((totalMb / totalPagamentos) * 100) : 0 },
        { name: "Dinheiro", value: round2(totalDinheiro), pct: totalPagamentos > 0 ? round1((totalDinheiro / totalPagamentos) * 100) : 0 },
        { name: "Mesa / Sala", value: round2(totalMesa), pct: totalPagamentos > 0 ? round1((totalMesa / totalPagamentos) * 100) : 0 },
        { name: "Uber Eats", value: round2(totalUber), pct: totalPagamentos > 0 ? round1((totalUber / totalPagamentos) * 100) : 0 },
      ].filter((c) => c.value > 0);

      const payload = {
        generatedAt: new Date().toISOString(),
        period,
        comparePeriod,
        kpis: {
          vendasFechos: round2(vendasCurr),
          vendasDeltaPct: pctDelta(vendasCurr, vendasPrev),
          comprasArmazem: round2(comprasCurr),
          comprasDeltaPct: pctDelta(comprasCurr, comprasPrev),
          comprasFaturasStock: round2(comprasFaturasStockCurr),
          despesasFinanceiro: round2(despesasFinCurr),
          despesasDeltaPct: pctDelta(despesasFinCurr, despesasFinPrev),
          foodCostPct: foodCostGlobal,
          foodCostDeltaPp:
            vendasCurr > 0 && vendasPrev > 0 ? round1(foodCostGlobal - foodCostPrev) : null,
          totalReceberAberto: round2(totalReceberAberto),
          totalReceberVencido: round2(totalReceberVencido),
          totalPagarAberto: round2(totalPagarAberto),
          totalPagarVencido: round2(totalPagarVencido),
          capitalStock: round2(capitalStock),
          numPedidos: numPedidosCurr,
          numPedidosDeltaPct: pctDelta(numPedidosCurr, numPedidosPrev),
          ticketMedioPedido: numPedidosCurr > 0 ? round2(comprasCurr / numPedidosCurr) : 0,
          margemBrutaArmazem: round2(comprasCurr - ivaDebitoCurr - cmvArmazemCurr),
          ivaDebito: round2(ivaDebitoCurr),
          ivaCredito: round2(ivaCreditoCurr),
          difCaixaTotal: round2(difCaixaCurr),
          despesasCaixa: round2(despesasCaixaCurr),
          numLojasAtivas: commercialStores.filter((s) => s.vendasFechos > 0 || s.comprasArmazem > 0).length,
          totalLojas: commercialStores.length,
        },
        compareKpis: {
          vendasFechos: round2(vendasPrev),
          comprasArmazem: round2(comprasPrev),
          despesasFinanceiro: round2(despesasFinPrev),
          foodCostPct: foodCostPrev,
          numPedidos: numPedidosPrev,
        },
        paymentChannels,
        stores,
        monthlySeries,
        dailySeries,
        rankings: {
          lojas: stores,
          produtos,
          fornecedores,
          centrosCusto,
          contasAnalise,
        },
        insights,
      };

      if (cache) cache.set(cacheKey, payload, 120);
      res.json(payload);
    } catch (error: any) {
      console.error("Erro em /api/gerente/overview:", error);
      res.status(500).json({ error: "Erro ao consolidar indicadores executivos: " + (error.message || String(error)) });
    }
  });

  // --- 2. COBRANÇAS (CONTAS A RECEBER DAS LOJAS) ---
  app.get("/api/gerente/cobrancas", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;

    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const statusFilter = String(req.query.status || "aberto").toLowerCase();
      const lojaIdFilter = req.query.lojaId ? String(req.query.lojaId).trim() : "";

      const [refMaps, usersRes, pedidosFlatRows] = await Promise.all([
        fetchReferenceMaps(supabase, cache),
        supabase
          .from("users")
          .select("id, name, email, role, manager_name, phone, address")
          .eq("role", "loja")
          .order("name"),
        fetchAllPaginated((from, to) => {
          let q = supabase
            .from("pedidos")
            .select("id, user_id, status, total, observacoes, created_at")
            .in("status", ["pronto", "entregue"])
            .order("created_at", { ascending: true })
            .range(from, to);
          if (lojaIdFilter) q = q.eq("user_id", lojaIdFilter);
          return q;
        }),
      ]);

      const itemsByPedido = await fetchPedidoItemsMap(
        supabase,
        pedidosFlatRows.map((p: any) => p.id),
        refMaps.produtoMap
      );
      const pedidosRows = pedidosFlatRows.map((p: any) => ({
        ...p,
        pedido_itens: itemsByPedido.get(String(p.id)) || [],
      }));

      const storeUsers = (usersRes.data || []).filter((u: any) => !isDemoPresentationUser(u));
      const storeMap = new Map<string, any>();
      for (const u of storeUsers) storeMap.set(String(u.id), u);

      const aging = {
        atual_0_7: { label: "0–7 dias", valor: 0, count: 0 },
        atraso_8_15: { label: "8–15 dias", valor: 0, count: 0 },
        atraso_16_30: { label: "16–30 dias", valor: 0, count: 0 },
        critico_30_mais: { label: "> 30 dias", valor: 0, count: 0 },
      };

      const resumoMap = new Map<string, any>();
      const pedidosAbertos: any[] = [];

      let totalGeralAberto = 0;
      let totalVencido8Mais = 0;
      let totalCritico30Mais = 0;

      for (const p of pedidosRows) {
        const store = storeMap.get(String(p.user_id));
        const amounts = computeOrderAmounts(p);
        const dt = p.created_at ? new Date(p.created_at) : new Date();
        const diasAberto = Math.max(0, Math.floor((today.getTime() - dt.getTime()) / 86400000));

        let faixa: "0-7" | "8-15" | "16-30" | "30+" = "0-7";
        if (diasAberto > 30) {
          faixa = "30+";
          aging.critico_30_mais.valor += amounts.totalComIva;
          aging.critico_30_mais.count += 1;
          totalCritico30Mais += amounts.totalComIva;
          totalVencido8Mais += amounts.totalComIva;
        } else if (diasAberto > 15) {
          faixa = "16-30";
          aging.atraso_16_30.valor += amounts.totalComIva;
          aging.atraso_16_30.count += 1;
          totalVencido8Mais += amounts.totalComIva;
        } else if (diasAberto > 7) {
          faixa = "8-15";
          aging.atraso_8_15.valor += amounts.totalComIva;
          aging.atraso_8_15.count += 1;
          totalVencido8Mais += amounts.totalComIva;
        } else {
          aging.atual_0_7.valor += amounts.totalComIva;
          aging.atual_0_7.count += 1;
        }

        if (statusFilter === "vencido" && diasAberto <= 7) continue;
        if (statusFilter === "critico" && diasAberto <= 30) continue;

        totalGeralAberto += amounts.totalComIva;

        const orderRecord = {
          id: p.id,
          lojaId: String(p.user_id),
          lojaNome: store?.name || "Loja",
          status: p.status,
          data: String(p.created_at || "").slice(0, 10),
          createdAt: p.created_at,
          diasAberto,
          faixa,
          numItens: Array.isArray(p.pedido_itens) ? p.pedido_itens.length : 0,
          subtotal: amounts.subtotal,
          iva: amounts.iva,
          totalComIva: amounts.totalComIva,
          observacoes: p.observacoes || "",
        };
        pedidosAbertos.push(orderRecord);

        const sKey = String(p.user_id);
        if (!resumoMap.has(sKey)) {
          resumoMap.set(sKey, {
            lojaId: sKey,
            lojaNome: store?.name || "Loja",
            email: store?.email || "",
            managerName: store?.manager_name || "",
            phone: store?.phone || "",
            numPedidos: 0,
            subtotal: 0,
            iva: 0,
            totalComIva: 0,
            maiorAtrasoDias: 0,
            pedidoMaisAntigo: orderRecord.data,
            pedidos: [],
          });
        }
        const entry = resumoMap.get(sKey);
        entry.numPedidos += 1;
        entry.subtotal += amounts.subtotal;
        entry.iva += amounts.iva;
        entry.totalComIva += amounts.totalComIva;
        if (diasAberto > entry.maiorAtrasoDias) {
          entry.maiorAtrasoDias = diasAberto;
          entry.pedidoMaisAntigo = orderRecord.data;
        }
        entry.pedidos.push(orderRecord);
      }

      const resumoPorLoja = Array.from(resumoMap.values())
        .map((r) => ({
          ...r,
          subtotal: round2(r.subtotal),
          iva: round2(r.iva),
          totalComIva: round2(r.totalComIva),
          urgencia:
            r.maiorAtrasoDias > 30
              ? "critica"
              : r.maiorAtrasoDias > 15
              ? "alta"
              : r.maiorAtrasoDias > 7
              ? "media"
              : "normal",
        }))
        .sort((a, b) => b.totalComIva - a.totalComIva);

      // Recently paid (last 30 days) for executive visibility
      const thirtyDaysAgoIso = new Date(today.getTime() - 30 * 86400000).toISOString();
      const { data: recentPaid } = await supabase
        .from("pedidos")
        .select("id, user_id, total, created_at, status")
        .eq("status", "concluido")
        .gte("created_at", thirtyDaysAgoIso)
        .order("created_at", { ascending: false })
        .limit(40);

      const recentPaidTotal = (recentPaid || []).reduce(
        (acc: number, p: any) => acc + Number(p.total || 0),
        0
      );

      res.json({
        generatedAt: new Date().toISOString(),
        summary: {
          totalGeralAberto: round2(totalGeralAberto),
          totalVencido8Mais: round2(totalVencido8Mais),
          totalCritico30Mais: round2(totalCritico30Mais),
          numPedidosAbertos: pedidosAbertos.length,
          numLojasDevedoras: resumoPorLoja.length,
          recebidoUltimos30d: round2(recentPaidTotal),
        },
        aging: {
          atual_0_7: { ...aging.atual_0_7, valor: round2(aging.atual_0_7.valor) },
          atraso_8_15: { ...aging.atraso_8_15, valor: round2(aging.atraso_8_15.valor) },
          atraso_16_30: { ...aging.atraso_16_30, valor: round2(aging.atraso_16_30.valor) },
          critico_30_mais: { ...aging.critico_30_mais, valor: round2(aging.critico_30_mais.valor) },
        },
        resumoPorLoja,
        pedidosAbertos,
        lojas: storeUsers.map((u: any) => ({ id: String(u.id), name: u.name })),
      });
    } catch (error: any) {
      console.error("Erro em /api/gerente/cobrancas:", error);
      res.status(500).json({ error: "Erro ao carregar cobranças: " + (error.message || String(error)) });
    }
  });

  // --- 3. APRESENTAÇÕES & SLIDES ---
  app.get("/api/gerente/apresentacoes", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;
    try {
      const list = await listPresentations(supabase, cache);
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/gerente/apresentacoes", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;
    try {
      const created = await createPresentation(
        req.body || {},
        req.user?.name || "Gerente Geral",
        supabase,
        cache
      );
      res.status(201).json(created);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/gerente/apresentacoes/:id", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;
    try {
      const updated = await updatePresentation(req.params.id, req.body || {}, supabase, cache);
      if (!updated) return res.status(404).json({ error: "Apresentação não encontrada." });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/gerente/apresentacoes/:id", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;
    try {
      const removed = await deletePresentation(req.params.id, supabase, cache);
      if (!removed) return res.status(404).json({ error: "Apresentação não encontrada." });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- 4. METAS POR LOJA ---
  app.get("/api/gerente/metas", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;
    try {
      const state = await getGoalsState(supabase, cache);
      res.json(state);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/gerente/metas", authenticateToken, async (req: any, res: any) => {
    if (!ensureGerenteOrAdmin(req, res)) return;
    try {
      const state = await saveStoreGoals(
        {
          monthKey: typeof req.body?.monthKey === "string" ? req.body.monthKey : undefined,
          metasPorLoja: req.body?.metasPorLoja || {},
        },
        supabase,
        cache
      );
      res.json(state);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}
