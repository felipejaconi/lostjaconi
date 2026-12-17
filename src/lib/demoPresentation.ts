export const DEMO_PRESENTATION_EMAIL = "jaconiweb@gmail.com";
export const DEMO_SCALE = 7;
export const DEMO_ORDER_COUNT_SCALE = 5;
export const DEMO_VENDAS_LOJAS_SCALE = 15;

export function isDemoPresentationUser(user: any): boolean {
  if (!user) return false;
  return String(user.email || "").trim().toLowerCase() === DEMO_PRESENTATION_EMAIL;
}

function cloneDeep<T>(val: T): T {
  if (val === null || val === undefined || typeof val !== "object") return val;
  return JSON.parse(JSON.stringify(val));
}

function roundMoney(val: number): number {
  return Math.round(val * 100) / 100;
}

function scaleMoney(val: any, factor = DEMO_SCALE): any {
  if (val === null || val === undefined || val === "") return val;
  const num = Number(val);
  if (!Number.isFinite(num)) return val;
  return Math.round(num * factor * 100) / 100;
}

function scaleQty(val: any, factor = DEMO_SCALE): any {
  if (val === null || val === undefined || val === "") return val;
  const num = Number(val);
  if (!Number.isFinite(num)) return val;
  return Math.round(num * factor * 1000) / 1000;
}

function scaleInt(val: any, factor = DEMO_SCALE): any {
  if (val === null || val === undefined || val === "") return val;
  const num = Number(val);
  if (!Number.isFinite(num)) return val;
  return Math.round(num * factor);
}

function scaleBalanceTagInMotivo(motivo: any, factor = DEMO_SCALE): any {
  if (typeof motivo !== "string") return motivo;
  return motivo.replace(
    /\[bal:(-?\d+(?:\.\d+)?)->(-?\d+(?:\.\d+)?)\]/gi,
    (_full, a, b) => {
      const scaledA = scaleQty(Number(a), factor);
      const scaledB = scaleQty(Number(b), factor);
      return `[bal:${scaledA}->${scaledB}]`;
    }
  );
}

function scaleOrder(order: any): any {
  if (!order || typeof order !== "object") return order;
  if (order.total !== undefined && order.total !== null) {
    order.total = scaleMoney(order.total);
  }
  if (order.total_com_iva !== undefined && order.total_com_iva !== null) {
    order.total_com_iva = scaleMoney(order.total_com_iva);
  }
  if (order.total_iva !== undefined && order.total_iva !== null) {
    order.total_iva = scaleMoney(order.total_iva);
  }
  if (order.total_subtotal !== undefined && order.total_subtotal !== null) {
    order.total_subtotal = scaleMoney(order.total_subtotal);
  }
  if (Array.isArray(order.pedido_itens)) {
    order.pedido_itens = order.pedido_itens.map((it: any) => {
      if (!it || typeof it !== "object") return it;
      if (it.quantidade !== undefined) it.quantidade = scaleQty(it.quantidade);
      if (it.quantidade_pedida !== undefined) it.quantidade_pedida = scaleQty(it.quantidade_pedida);
      if (it.display_qty !== undefined && it.display_qty !== null) it.display_qty = scaleQty(it.display_qty);
      if (it.produto && typeof it.produto === "object" && it.produto.stock_armazem !== undefined) {
        it.produto.stock_armazem = scaleQty(it.produto.stock_armazem);
      }
      return it;
    });
  }
  return order;
}

function scaleFatura(fatura: any): any {
  if (!fatura || typeof fatura !== "object") return fatura;
  if (fatura.valor_liquido !== undefined && fatura.valor_liquido !== null) {
    fatura.valor_liquido = scaleMoney(fatura.valor_liquido);
  }
  if (fatura.valor_iva !== undefined && fatura.valor_iva !== null) {
    fatura.valor_iva = scaleMoney(fatura.valor_iva);
  }
  if (fatura.valor_total !== undefined && fatura.valor_total !== null) {
    fatura.valor_total = scaleMoney(fatura.valor_total);
  }
  if (fatura.valor_pendente !== undefined && fatura.valor_pendente !== null) {
    fatura.valor_pendente = scaleMoney(fatura.valor_pendente);
  }
  if (Array.isArray(fatura.pagamentos)) {
    fatura.pagamentos = fatura.pagamentos.map((p: any) =>
      p && typeof p === "object" ? { ...p, valor: scaleMoney(p.valor) } : p
    );
  }
  if (Array.isArray(fatura.movimentos_financeiros)) {
    fatura.movimentos_financeiros = fatura.movimentos_financeiros.map((m: any) =>
      m && typeof m === "object" ? { ...m, valor: scaleMoney(m.valor) } : m
    );
  }
  if (Array.isArray(fatura.fatura_itens)) {
    fatura.fatura_itens = fatura.fatura_itens.map((it: any) => {
      if (!it || typeof it !== "object") return it;
      if (it.quantidade !== undefined) it.quantidade = scaleQty(it.quantidade);
      if (it.valor_liquido !== undefined && it.valor_liquido !== null) it.valor_liquido = scaleMoney(it.valor_liquido);
      if (it.valor_iva !== undefined && it.valor_iva !== null) it.valor_iva = scaleMoney(it.valor_iva);
      if (it.valor_total !== undefined && it.valor_total !== null) it.valor_total = scaleMoney(it.valor_total);
      if (it.produto && typeof it.produto === "object" && it.produto.stock_armazem !== undefined) {
        it.produto.stock_armazem = scaleQty(it.produto.stock_armazem);
      }
      return it;
    });
  }
  return fatura;
}

function scaleProduct(prod: any): any {
  if (!prod || typeof prod !== "object") return prod;
  if (prod.stock_armazem !== undefined && prod.stock_armazem !== null) {
    prod.stock_armazem = scaleQty(prod.stock_armazem);
  }
  if (Array.isArray(prod.lotes)) {
    prod.lotes = prod.lotes.map((l: any) => {
      if (!l || typeof l !== "object") return l;
      if (l.quantidade !== undefined) l.quantidade = scaleQty(l.quantidade);
      if (l.quantidade_atual !== undefined) l.quantidade_atual = scaleQty(l.quantidade_atual);
      if (l.quantidade_inicial !== undefined) l.quantidade_inicial = scaleQty(l.quantidade_inicial);
      return l;
    });
  }
  return prod;
}

function scaleFleetVehicle(v: any): any {
  if (!v || typeof v !== "object") return v;
  if (v.km_atual !== undefined) v.km_atual = scaleInt(v.km_atual, 1.5);
  if (v.km_ultima_troca_oleo !== undefined) v.km_ultima_troca_oleo = scaleInt(v.km_ultima_troca_oleo, 1.5);
  if (v.km_proxima_troca_oleo !== undefined) v.km_proxima_troca_oleo = scaleInt(v.km_proxima_troca_oleo, 1.5);
  if (v.kmRestantesOleo !== undefined) v.kmRestantesOleo = scaleInt(v.kmRestantesOleo, 1.5);
  if (Array.isArray(v.abastecimentos)) {
    v.abastecimentos = v.abastecimentos.map((ab: any) =>
      ab && typeof ab === "object"
        ? {
            ...ab,
            litros: scaleQty(ab.litros),
            valor_total: scaleMoney(ab.valor_total),
            km: ab.km !== undefined ? scaleInt(ab.km, 1.5) : ab.km,
          }
        : ab
    );
  }
  if (Array.isArray(v.manutencoes)) {
    v.manutencoes = v.manutencoes.map((mn: any) =>
      mn && typeof mn === "object"
        ? {
            ...mn,
            custo: scaleMoney(mn.custo),
            km: mn.km !== undefined ? scaleInt(mn.km, 1.5) : mn.km,
          }
        : mn
    );
  }
  if (v.totalGastoCombustivel !== undefined) v.totalGastoCombustivel = scaleMoney(v.totalGastoCombustivel);
  if (v.totalGastoManutencao !== undefined) v.totalGastoManutencao = scaleMoney(v.totalGastoManutencao);
  return v;
}

export function transformDemoPayload(path: string, rawData: any): any {
  if (rawData === null || rawData === undefined) return rawData;

  const cleanPath = String(path || "").split("?")[0];
  const data = cloneDeep(rawData);

  if (cleanPath === "/api/admin/stats") {
    data.totalVendas = scaleMoney(data.totalVendas);
    data.pedidosPendentes = scaleInt(data.pedidosPendentes);
    data.totalStockQty = scaleQty(data.totalStockQty);
    if (data.erp && typeof data.erp === "object") {
      data.erp.comprasMes = scaleMoney(data.erp.comprasMes);
      data.erp.despesasMes = scaleMoney(data.erp.despesasMes);
      data.erp.dividaFornecedores = scaleMoney(data.erp.dividaFornecedores);
      data.erp.capitalStock = scaleMoney(data.erp.capitalStock);
      data.erp.vendasMes = scaleMoney(data.erp.vendasMes);
      data.erp.cmv = scaleMoney(data.erp.cmv);
      data.erp.ivaCreditoMes = scaleMoney(data.erp.ivaCreditoMes);
      data.erp.ivaDebitoMes = scaleMoney(data.erp.ivaDebitoMes);
      data.erp.lucroBruto = roundMoney(Number(data.erp.vendasMes || 0) - Number(data.erp.cmv || 0));
      data.erp.lucroLiquido = roundMoney(
        Number(data.erp.vendasMes || 0) - Number(data.erp.cmv || 0) - Number(data.erp.despesasMes || 0)
      );
    }
    return data;
  }

  if (cleanPath === "/api/admin/reports/summary-metrics") {
    data.totalPagarGeral = scaleMoney(data.totalPagarGeral);
    data.totalPagarVencido = scaleMoney(data.totalPagarVencido);
    data.totalReceberVencido = scaleMoney(data.totalReceberVencido);
    data.totalRecebido = scaleMoney(data.totalRecebido);
    data.saldo = roundMoney(Number(data.totalReceberVencido || 0) - Number(data.totalPagarVencido || 0));
    return data;
  }

  if (cleanPath === "/api/admin/financial/summary") {
    data.totalPendenteCompras = scaleMoney(data.totalPendenteCompras);
    data.totalPendenteDespesas = scaleMoney(data.totalPendenteDespesas);
    data.totalVencido = scaleMoney(data.totalVencido);
    data.totalIvaCredito = scaleMoney(data.totalIvaCredito);
    data.totalIvaDebito = scaleMoney(data.totalIvaDebito);
    data.totalReceber = scaleMoney(data.totalReceber);
    if (data.custosPorLojaId && typeof data.custosPorLojaId === "object") {
      for (const k of Object.keys(data.custosPorLojaId)) {
        data.custosPorLojaId[k] = scaleMoney(data.custosPorLojaId[k]);
      }
    }
    if (data.custosPorCentroNome && typeof data.custosPorCentroNome === "object") {
      for (const k of Object.keys(data.custosPorCentroNome)) {
        data.custosPorCentroNome[k] = scaleMoney(data.custosPorCentroNome[k]);
      }
    }
    if (Array.isArray(data.expiringBills)) {
      data.expiringBills = data.expiringBills.map(scaleFatura);
    }
    return data;
  }

  if (cleanPath === "/api/admin/home-summary") {
    data.pendingOrdersCount = scaleInt(data.pendingOrdersCount);
    if (Array.isArray(data.recentOrders)) {
      data.recentOrders = data.recentOrders.map(scaleOrder);
    }
    if (Array.isArray(data.produtosAlertas)) {
      data.produtosAlertas = data.produtosAlertas.map(scaleProduct);
    }
    return data;
  }

  if (cleanPath === "/api/admin/chart-data" && Array.isArray(data)) {
    return data.map((d: any) => ({
      ...d,
      vendas: scaleMoney(d.vendas),
      despesas: scaleMoney(d.despesas),
      compras: scaleMoney(d.compras),
    }));
  }

  if (cleanPath === "/api/admin/dashboard-extended") {
    if (Array.isArray(data.topLojas)) {
      data.topLojas = data.topLojas.map((l: any) => ({ ...l, total: scaleMoney(l.total) }));
    }
    if (Array.isArray(data.topProdutos)) {
      data.topProdutos = data.topProdutos.map((p: any) => ({ ...p, quantity: scaleQty(p.quantity) }));
    }
    if (Array.isArray(data.topFornecedores)) {
      data.topFornecedores = data.topFornecedores.map((f: any) => ({ ...f, total: scaleMoney(f.total) }));
    }
    return data;
  }

  if (cleanPath === "/api/admin/analytics/consumo" && Array.isArray(data)) {
    return data.map((c: any) => {
      const mensal = scaleMoney(c.mensal);
      const rawNumPedidos = Number(c.numPedidos || 0);
      const numPedidos = rawNumPedidos > 0 ? Math.max(1, scaleInt(rawNumPedidos, DEMO_ORDER_COUNT_SCALE)) : 0;
      return {
        ...c,
        diario: scaleMoney(c.diario),
        semanal: scaleMoney(c.semanal),
        mensal,
        mensal_sem_iva: scaleMoney(c.mensal_sem_iva),
        despesasMensal: scaleMoney(c.despesasMensal),
        mesAnterior: scaleMoney(c.mesAnterior),
        totalHistorico: scaleMoney(c.totalHistorico),
        numPedidos,
        mediaPedido: numPedidos > 0 ? (Number(mensal) / numPedidos).toFixed(2) : 0,
      };
    });
  }

  if (cleanPath === "/api/admin/vendas_lojas" && typeof data === "object" && !Array.isArray(data)) {
    for (const k of Object.keys(data)) {
      data[k] = scaleMoney(data[k], DEMO_VENDAS_LOJAS_SCALE);
    }
    return data;
  }

  if (cleanPath === "/api/admin/fechos" && Array.isArray(data)) {
    return data.map((f: any) => ({
      ...f,
      sys_mb: scaleMoney(f.sys_mb, DEMO_VENDAS_LOJAS_SCALE),
      sys_dinheiro: scaleMoney(f.sys_dinheiro, DEMO_VENDAS_LOJAS_SCALE),
      sys_mesa: scaleMoney(f.sys_mesa, DEMO_VENDAS_LOJAS_SCALE),
      sys_uber: scaleMoney(f.sys_uber, DEMO_VENDAS_LOJAS_SCALE),
      sys_total: scaleMoney(f.sys_total, DEMO_VENDAS_LOJAS_SCALE),
      real_mb: scaleMoney(f.real_mb, DEMO_VENDAS_LOJAS_SCALE),
      real_dinheiro: scaleMoney(f.real_dinheiro, DEMO_VENDAS_LOJAS_SCALE),
      real_mesa: scaleMoney(f.real_mesa, DEMO_VENDAS_LOJAS_SCALE),
      real_uber: scaleMoney(f.real_uber, DEMO_VENDAS_LOJAS_SCALE),
      real_total: scaleMoney(f.real_total, DEMO_VENDAS_LOJAS_SCALE),
      despesas: scaleMoney(f.despesas, DEMO_VENDAS_LOJAS_SCALE),
      dif_sis_apre: scaleMoney(f.dif_sis_apre, DEMO_VENDAS_LOJAS_SCALE),
      total_sistema: scaleMoney(f.total_sistema, DEMO_VENDAS_LOJAS_SCALE),
      diferenca: scaleMoney(f.diferenca, DEMO_VENDAS_LOJAS_SCALE),
    }));
  }

  if (cleanPath === "/api/produtos" && Array.isArray(data)) {
    return data.map(scaleProduct);
  }

  if (/^\/api\/produtos\/[^/]+\/stock$/.test(cleanPath) && typeof data === "object") {
    return { ...data, stock: scaleQty(data.stock) };
  }

  if (cleanPath === "/api/pedidos" && Array.isArray(data)) {
    return data.map(scaleOrder);
  }

  if (/^\/api\/pedidos\/[^/]+$/.test(cleanPath) && typeof data === "object") {
    return scaleOrder(data);
  }

  if (cleanPath === "/api/admin/financial/pedidos" && Array.isArray(data)) {
    return data.map((p: any) => ({
      ...p,
      total_subtotal: scaleMoney(p.total_subtotal),
      total_iva: scaleMoney(p.total_iva),
      total_com_iva: scaleMoney(p.total_com_iva),
    }));
  }

  if ((cleanPath === "/api/admin/faturas" || cleanPath === "/api/admin/faturas-financeiro") && Array.isArray(data)) {
    return data.map(scaleFatura);
  }

  if (cleanPath === "/api/admin/stock/movimentacoes" && Array.isArray(data)) {
    return data.map((m: any) => {
      const next = { ...m };
      next.quantidade = scaleQty(next.quantidade);
      if (next.display_qty !== undefined && next.display_qty !== null) {
        next.display_qty = scaleQty(next.display_qty);
      }
      if (next.stock_antes !== undefined && next.stock_antes !== null) {
        next.stock_antes = scaleQty(next.stock_antes);
      }
      if (next.stock_depois !== undefined && next.stock_depois !== null) {
        next.stock_depois = scaleQty(next.stock_depois);
      }
      if (next.motivo) {
        next.motivo = scaleBalanceTagInMotivo(next.motivo);
      }
      if (next.produto && typeof next.produto === "object" && next.produto.stock_armazem !== undefined) {
        next.produto.stock_armazem = scaleQty(next.produto.stock_armazem);
      }
      return next;
    });
  }

  if (cleanPath === "/api/admin/stock/faltas" && typeof data === "object") {
    data.pendingOrdersCount = scaleInt(data.pendingOrdersCount);
    if (Array.isArray(data.items)) {
      data.items = data.items.map((it: any) => ({
        ...it,
        stock_armazem: scaleQty(it.stock_armazem),
        requested: scaleQty(it.requested),
        diff: scaleQty(it.diff),
        orders: Array.isArray(it.orders)
          ? it.orders.map((o: any) => ({
              ...o,
              requestedQty: scaleQty(o.requestedQty),
              displayQty: scaleQty(o.displayQty),
            }))
          : it.orders,
      }));
    }
    return data;
  }

  if (cleanPath === "/api/admin/reports/estoque" && Array.isArray(data)) {
    return data.map((r: any) => ({
      ...r,
      quantidade_atual: scaleQty(r.quantidade_atual),
    }));
  }

  if (cleanPath === "/api/admin/giro" && Array.isArray(data)) {
    return data.map((g: any) => {
      const totalsByMonth: Record<string, any> = {};
      if (g.totals_by_month && typeof g.totals_by_month === "object") {
        for (const k of Object.keys(g.totals_by_month)) {
          totalsByMonth[k] = scaleQty(g.totals_by_month[k]);
        }
      }
      return {
        ...g,
        velocidade: scaleQty(g.velocidade),
        ultimo_pedido_qty: scaleQty(g.ultimo_pedido_qty),
        total_qty: scaleQty(g.total_qty),
        total_dia: scaleQty(g.total_dia),
        total_semana: scaleQty(g.total_semana),
        total_mes: scaleQty(g.total_mes),
        total_ano: scaleQty(g.total_ano),
        numero_pedidos: scaleInt(g.numero_pedidos, DEMO_ORDER_COUNT_SCALE),
        totals_by_month: totalsByMonth,
      };
    });
  }

  if (cleanPath === "/api/admin/relatorios/consumo-mensal" && Array.isArray(data)) {
    return data.map((r: any) => ({
      ...r,
      quantidade_total: scaleQty(r.quantidade_total),
    }));
  }

  if (
    (/^\/api\/admin\/fornecedores\/[^/]+\/produtos$/.test(cleanPath) ||
      /^\/api\/admin\/produtos\/[^/]+\/fornecedores$/.test(cleanPath)) &&
    Array.isArray(data)
  ) {
    return data.map((r: any) => ({
      ...r,
      quantidade_total: scaleQty(r.quantidade_total),
    }));
  }

  if (cleanPath === "/api/admin/fleet" && Array.isArray(data)) {
    return data.map(scaleFleetVehicle);
  }

  if (cleanPath === "/api/admin/fleet/stats" && typeof data === "object") {
    return {
      ...data,
      totalKm: scaleInt(data.totalKm, 1.5),
      kmMedio: scaleInt(data.kmMedio, 1.5),
      totalCombustivel: scaleMoney(data.totalCombustivel),
      totalManutencoes: scaleMoney(data.totalManutencoes),
      custoTotal: roundMoney(
        Number(scaleMoney(data.totalCombustivel) || 0) + Number(scaleMoney(data.totalManutencoes) || 0)
      ),
    };
  }

  if (/^\/api\/wms\/pedidos-pendentes\/[^/]+$/.test(cleanPath) && typeof data === "object") {
    if (Array.isArray(data.itens)) {
      data.itens = data.itens.map((it: any) => ({
        ...it,
        quantidade_solicitada: scaleQty(it.quantidade_solicitada),
      }));
    }
    return data;
  }

  return data;
}

export function buildDemoMutationResponse(req: any): any {
  const cleanPath = String(req.path || "").split("?")[0];
  const body = req.body && typeof req.body === "object" ? req.body : {};

  if (cleanPath === "/api/admin/fechos") {
    const sys_mb = Number(body.sys_mb || 0);
    const sys_dinheiro = Number(body.sys_dinheiro || 0);
    const sys_mesa = Number(body.sys_mesa || 0);
    const sys_uber = Number(body.sys_uber || 0);
    const real_mb = Number(body.real_mb || 0);
    const real_dinheiro = Number(body.real_dinheiro || 0);
    const real_mesa = Number(body.real_mesa || 0);
    const real_uber = Number(body.real_uber || 0);
    const despesas = Number(body.despesas || 0);
    const sys_total = sys_mb + sys_dinheiro + sys_mesa + sys_uber;
    const real_total = real_mb + real_dinheiro + real_mesa + real_uber;
    const dif_sis_apre = real_total + despesas - sys_total;

    return {
      id: `demo-fecho-${Date.now()}`,
      loja_id: body.loja_id,
      data: body.data,
      sys_mb,
      sys_dinheiro,
      sys_mesa,
      sys_uber,
      sys_total,
      real_mb,
      real_dinheiro,
      real_mesa,
      real_uber,
      real_total,
      despesas,
      dif_sis_apre,
      formulas: body.formulas || null,
      simulated: true,
    };
  }

  if (cleanPath === "/api/admin/fleet") {
    return {
      id: `demo-frot-${Date.now()}`,
      status: "ativo",
      km_atual: Number(body.km_atual || 0),
      abastecimentos: [],
      manutencoes: [],
      temAlerta: false,
      alertas: [],
      totalGastoCombustivel: 0,
      totalGastoManutencao: 0,
      ...body,
      simulated: true,
    };
  }

  if (/^\/api\/admin\/fleet\/[^/]+/.test(cleanPath)) {
    const parts = cleanPath.split("/");
    const id = parts[4] || "demo-frot";
    return {
      id,
      matricula: body.matricula || "DEMO-00",
      marca: body.marca || "Viatura",
      modelo: body.modelo || "Demonstração",
      status: body.status || "ativo",
      km_atual: Number(body.km ?? body.km_atual ?? 50000),
      abastecimentos: Array.isArray(body.abastecimentos) ? body.abastecimentos : [],
      manutencoes: Array.isArray(body.manutencoes) ? body.manutencoes : [],
      temAlerta: false,
      alertas: [],
      ...body,
      simulated: true,
    };
  }

  if (cleanPath === "/api/produtos") {
    return {
      id: `demo-prod-${Date.now()}`,
      nome: body.nome || "Produto Demonstração",
      stock_armazem: Number(body.stock_armazem || 0),
      preco: Number(body.preco || 0),
      preco_custo: Number(body.preco_custo || 0),
      iva: body.iva !== undefined ? Number(body.iva) : 23,
      unidade_base: body.unidade_base || "un",
      simulated: true,
    };
  }

  return {
    success: true,
    simulated: true,
    message: "Operação simulada em modo de apresentação (sem alterações nos dados reais).",
  };
}
