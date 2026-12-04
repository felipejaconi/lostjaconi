import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { enrichOrdersWithTare, removeOrderTareDraft } from '../lib/wmsTareStore';
import { withStockBalanceTag } from '../lib/stockMovementBalance';
import { fetchFaturasFinanceiro } from '../lib/faturasFinanceiro';

export function setupOrdersRoutes({ app, supabase, authenticateToken, upload, uploadToSupabase, JWT_SECRET, cache }: any) {
  // Orders
  
  const invalidateOrderAndStockCaches = () => {
    const keys = cache.keys();
    const orderKeys = keys.filter((k: string) =>
      k.startsWith("pedidos_") ||
      k.startsWith("admin_analytics_consumo_") ||
      k.startsWith("admin_financial_pedidos")
    );
    if (orderKeys.length > 0) cache.del(orderKeys);
    cache.del("admin_stats");
    cache.del("admin_dashboard_extended");
    cache.del("admin_produtos");
  };

  const clearPedidosCache = (req: any, res: any, next: any) => {
    invalidateOrderAndStockCaches();
    next();
  };

  app.post("/api/pedidos", authenticateToken, clearPedidosCache, async (req: any, res: any) => {
    const { itens, total, observacoes, loja_id } = req.body;
    if (!Array.isArray(itens)) return res.status(400).json({ message: "Itens inválidos" });
    const userId = (["admin", "armazem"].includes(req.user.role) && loja_id) ? loja_id : req.user.id;
    try {
      const { data: order, error: orderErr } = await supabase.from("pedidos").insert([{
        user_id: userId, total, observacoes, status: "pendente"
      }]).select().single();
      if (orderErr) throw orderErr;

      const itemsToInsert = itens.map(i => ({
         pedido_id: order.id,
         produto_id: i.produto_id,
         quantidade: i.quantidade,
         preco_unitario: i.preco
      }));
      if (itemsToInsert.length > 0) {
         const { error: itemErr } = await supabase.from("pedido_itens").insert(itemsToInsert);
         if (itemErr) throw itemErr;
      }
      res.json(order);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });



  app.get("/api/pedidos", authenticateToken, async (req: any, res: any) => {
    const { viewMode, status, limit, all, startDate } = req.query;
    
    // Use more specific cache key including filters
    const cacheKey = `pedidos_${req.user.role}_${req.user.id}_v:${viewMode || 'none'}_s:${status || 'none'}_l:${limit || 'none'}_sd:${startDate || 'none'}`;
    const cached = cache.get(cacheKey);
    if (cached && !all) return res.json(cached);

    try {
      let query = supabase
        .from("pedidos")
        .select(`
          id, user_id, total, status, created_at, observacoes, 
          user:users(id, name),
          pedido_itens(
            id, produto_id, quantidade, preco_unitario, display_qty,
            produto:produtos(id, nome, imagem_url, unidade_base, iva, categoria:categorias(nome))
          )
        `)
        .order("created_at", { ascending: false });

      if (req.user.role === "loja") {
         query = query.eq("user_id", req.user.id);
      }

      if (startDate) {
        query = query.gte("created_at", startDate);
      }

      // Server-side status filtering
      if (status && status !== "todos" && status !== "all") {
        if (status === "entregue") {
          query = query.in("status", ["entregue", "concluido", "pronto"]);
        } else {
          query = query.eq("status", status);
        }
      }

      // Server-side date filtering (viewMode)
      const agora = new Date();
      agora.setHours(0, 0, 0, 0);

      if (viewMode === "diario") {
        const yesterday = new Date(agora);
        yesterday.setDate(yesterday.getDate() - 1);
        query = query.gte("created_at", yesterday.toISOString());
      } else if (viewMode === "semanal") {
        const sevenDaysAgo = new Date(agora);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        query = query.gte("created_at", sevenDaysAgo.toISOString());
      }

      if (limit) {
         query = query.limit(Number(limit));
      } else if (all !== "true" && (!viewMode || viewMode === "todos")) {
         // Prevent crashing on massive fetch unless explicitly requested
         query = query.limit(200);
      }

      const { data, error } = await query;
      if (error) throw error;
      
      const mapped = (data || []).map((d: any) => ({...d, loja_nome: d.user?.name}));
      const enriched = await enrichOrdersWithTare(mapped, supabase, cache);
      
      // Cache results for 30 seconds
      cache.set(cacheKey, enriched, 30);
      res.json(enriched);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/pedidos/:id", authenticateToken, async (req: any, res: any) => {
    try {
      const { data, error } = await supabase
        .from("pedidos")
        .select("*, user:users(id, name, address, phone), pedido_itens(*, produto:produtos(*, categoria:categorias(nome)))")
        .eq("id", req.params.id)
        .single();
      if (error) throw error;
      const [enrichedSingle] = await enrichOrdersWithTare(
        [{ ...data, loja_nome: data.user?.name }],
        supabase,
        cache,
      );
      res.json(enrichedSingle);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/pedidos/:id/status", authenticateToken, clearPedidosCache, async (req: any, res: any) => {
    try {
      const { status, keep_date } = req.body;
      const pedidoId = req.params.id;

      // 1. Fetch current order with items AND PRODUCT DETAILS
      const { data: currentOrder, error: fetchErr } = await supabase
        .from("pedidos")
        .select(`
          status, user_id, total, created_at,
          user:users(name),
          pedido_itens(*, produto:produtos(id, stock_armazem, fator_conversao_venda, unidade_base, iva))
        `)
        .eq("id", pedidoId)
        .single();
      
      if (fetchErr) throw fetchErr;
      if (!currentOrder) return res.status(404).json({ error: "Pedido não encontrado" });
      
      if (req.user.role !== "admin" && (currentOrder.status === "entregue" || currentOrder.status === "concluido")) {
        return res.status(403).json({ error: "Este pedido já foi entregue e só pode ser alterado por um administrador." });
      }

      const storeName = (currentOrder as any).user?.name || "Loja";
      const movementMotivo = `Entrega de Pedido #${pedidoId} para ${storeName}`;

      const updateData: any = { status };
      
      const wasDelivered = ["entregue", "concluido"].includes(currentOrder.status);
      const isNowDelivered = ["entregue", "concluido"].includes(status);

      if (isNowDelivered && !wasDelivered && !keep_date && status !== "concluido") {
        updateData.created_at = new Date().toISOString();
      }

      // 2. Perform status update
      const { data: updatedPedido, error: updateErr } = await supabase
        .from("pedidos")
        .update(updateData)
        .eq("id", pedidoId)
        .select()
        .single();
      
      if (updateErr) throw updateErr;

      // 3. LOGIC: DEDUCT stock if marked as delivered
      if (isNowDelivered && !wasDelivered) {
        const { data: existingMov } = await supabase
          .from("movimentacoes_stock")
          .select("id")
          .ilike("motivo", `%#${pedidoId}%`)
          .maybeSingle();

        if (!existingMov) {
          const items = currentOrder.pedido_itens || [];
          for (const item of items) {
            const prodId = item.produto_id;
            const qtyVenda = Number(item.quantidade);
            if (qtyVenda <= 0 || !item.produto) continue;

            const qtyBase = qtyVenda * (Number(item.produto.fator_conversao_venda) || 1);
            
            const { data: latestProd } = await supabase.from("produtos").select("stock_armazem").eq("id", prodId).single();
            const currentStock = latestProd ? Number(latestProd.stock_armazem) : (Number(item.produto.stock_armazem) || 0);
            
            const newStock = currentStock - qtyBase;
            await supabase.from("produtos").update({ stock_armazem: newStock }).eq("id", prodId);

            await supabase.from("movimentacoes_stock").insert([{
                produto_id: prodId,
                user_target_id: currentOrder.user_id,
                tipo: "saida",
                quantidade: qtyBase,
                display_qty: qtyVenda,
                display_unit: item.unidade || "un",
                unidade: item.produto.unidade_base || "un",
                motivo: withStockBalanceTag(movementMotivo, currentStock, newStock),
                user_id: req.user.id
            }]);

            const { data: storeStockExisting } = await supabase.from("stock_loja")
              .select("id, quantidade")
              .eq("user_id", currentOrder.user_id)
              .eq("produto_id", prodId)
              .maybeSingle();

            if (storeStockExisting) {
              await supabase.from("stock_loja").update({ 
                quantidade: Number(storeStockExisting.quantidade) + qtyBase,
                ultima_picagem: new Date().toISOString()
              }).eq("id", storeStockExisting.id);
            } else {
              await supabase.from("stock_loja").insert([{
                user_id: currentOrder.user_id,
                produto_id: prodId,
                quantidade: qtyBase,
                ultima_picagem: new Date().toISOString()
              }]);
            }
          }
        }
      } 
      // 4. LOGIC: REVERT stock if status is moved back from delivered
      else if (wasDelivered && !isNowDelivered) {
          const items = currentOrder.pedido_itens || [];
          for (const item of items) {
            const prodId = item.produto_id;
            const qtyVenda = Number(item.quantidade);
            if (qtyVenda <= 0 || !item.produto) continue;

            const qtyBase = qtyVenda * (Number(item.produto.fator_conversao_venda) || 1);
            
            const { data: latestProd } = await supabase.from("produtos").select("stock_armazem").eq("id", prodId).single();
            const currentStock = latestProd ? Number(latestProd.stock_armazem) : (Number(item.produto.stock_armazem) || 0);
            const newStock = currentStock + qtyBase;
            await supabase.from("produtos").update({ stock_armazem: newStock }).eq("id", prodId);

            const { data: storeStockExisting } = await supabase.from("stock_loja")
              .select("id, quantidade")
              .eq("user_id", currentOrder.user_id)
              .eq("produto_id", prodId)
              .maybeSingle();

            if (storeStockExisting) {
              await supabase.from("stock_loja").update({ 
                quantidade: Math.max(0, Number(storeStockExisting.quantidade) - qtyBase),
                ultima_picagem: new Date().toISOString()
              }).eq("id", storeStockExisting.id);
            }

            await supabase.from("movimentacoes_stock").insert([{
                produto_id: prodId,
                user_target_id: currentOrder.user_id,
                tipo: "entrada",
                quantidade: qtyBase,
                display_qty: qtyVenda,
                display_unit: item.unidade || "un",
                unidade: item.produto.unidade_base || "un",
                motivo: withStockBalanceTag(
                  `REVERSÃO: Pedido #${pedidoId} revertido de ${currentOrder.status} para ${status}`,
                  currentStock,
                  newStock
                ),
                user_id: req.user.id
            }]);
          }
      }

      res.json(updatedPedido);
    } catch (e: any) {
      console.error("Erro ao atualizar status do pedido:", e);
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/pedidos/:id", authenticateToken, clearPedidosCache, async (req: any, res: any) => {
    try {
      const pedidoId = req.params.id;
      // 1. Fetch current order with items AND PRODUCT DETAILS
      const { data: order, error: fetchErr } = await supabase
        .from("pedidos")
        .select("status, user_id, pedido_itens(*, produto:produtos(id, stock_armazem, fator_conversao_venda, unidade_base))")
        .eq("id", pedidoId)
        .single();
      
      if (fetchErr) throw fetchErr;
      if (!order) return res.status(404).json({ error: "Pedido não encontrado" });

      if (req.user.role === "armazem") {
        return res.status(403).json({ error: "Funcionários do armazém não podem excluir pedidos." });
      }
      if ((order.status === "entregue" || order.status === "concluido" || order.status === "pronto") && req.user.role !== "admin") {
        return res.status(403).json({ error: "Pedidos entregues só podem ser excluídos por administradores." });
      }

      // 2. REVERT stock if it was delivered
      if (order.status === "entregue" || order.status === "concluido") {
          const items = order.pedido_itens || [];
          for (const item of items) {
            const prodId = item.produto_id;
            const qtyVenda = Number(item.quantidade);
            if (qtyVenda <= 0 || !item.produto) continue;

            const qtyBase = qtyVenda * (Number(item.produto.fator_conversao_venda) || 1);
            
            const { data: latestProd } = await supabase.from("produtos").select("stock_armazem").eq("id", prodId).single();
            const currentStock = latestProd ? Number(latestProd.stock_armazem) : (Number(item.produto.stock_armazem) || 0);
            const newStock = currentStock + qtyBase;
            await supabase.from("produtos").update({ stock_armazem: newStock }).eq("id", prodId);

            const { data: storeStockExisting } = await supabase.from("stock_loja")
              .select("id, quantidade")
              .eq("user_id", order.user_id)
              .eq("produto_id", prodId)
              .maybeSingle();

            if (storeStockExisting) {
              await supabase.from("stock_loja").update({ 
                quantidade: Math.max(0, Number(storeStockExisting.quantidade) - qtyBase),
                ultima_picagem: new Date().toISOString()
              }).eq("id", storeStockExisting.id);
            }

            await supabase.from("movimentacoes_stock").insert([{
                produto_id: prodId,
                user_target_id: order.user_id,
                tipo: "entrada",
                quantidade: qtyBase,
                display_qty: qtyVenda,
                display_unit: item.unidade || "un",
                unidade: item.produto.unidade_base || "un",
                motivo: withStockBalanceTag(
                  `ELIMINAÇÃO: Stock devolvido após apagar Pedido #${pedidoId}`,
                  currentStock,
                  newStock
                ),
                user_id: req.user.id
            }]);
          }
      }

      const { error } = await supabase.from("pedidos").delete().eq("id", pedidoId);
      if (error) throw error;
      await removeOrderTareDraft(pedidoId, supabase, cache);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  const isOrderStockAlreadyDelivered = async (order: any, orderId: any) => {
    if (!order) return false;
    if (["entregue", "concluido"].includes(order.status)) return true;
    if (order.status === "pronto") {
      const { data: existingMov } = await supabase
        .from("movimentacoes_stock")
        .select("id")
        .ilike("motivo", `%#${orderId}%`)
        .limit(1);
      return Boolean(existingMov && existingMov.length > 0);
    }
    return false;
  };

  app.put("/api/pedidos/:orderId/itens/:itemId", authenticateToken, clearPedidosCache, async (req: any, res: any) => {
    try {
      const orderId = req.params.orderId;
      const itemId = req.params.itemId;

      // Check if order is delivered before updating item
      const { data: order } = await supabase
        .from("pedidos")
        .select("status, user_id, user:users(name)")
        .eq("id", orderId)
        .single();
      if (order && (order.status === "entregue" || order.status === "concluido" || order.status === "pronto") && req.user.role !== "admin") {
        return res.status(403).json({ error: "Pedidos entregues só podem ser editados por administradores." });
      }

      const { data: prevItem } = await supabase
        .from("pedido_itens")
        .select("produto_id, quantidade, preco_unitario, produto:produtos(id, preco, stock_armazem, fator_conversao_venda, unidade_base)")
        .eq("id", itemId)
        .maybeSingle();

      const updateData: any = {};
      if (req.body.quantidade !== undefined) updateData.quantidade = req.body.quantidade;
      // Only admin can change item price manually
      if (req.user.role === "admin" && req.body.preco_unitario !== undefined) {
        updateData.preco_unitario = Number(req.body.preco_unitario) || 0;
      } else if (prevItem && (!prevItem.preco_unitario || Number(prevItem.preco_unitario) === 0)) {
        const catPrice = Number((prevItem as any).produto?.preco || 0);
        if (catPrice > 0) {
          updateData.preco_unitario = catPrice;
        }
      }

      const { error } = await supabase.from("pedido_itens").update(updateData).eq("id", itemId);
      if (error) throw error;

      // If order is already delivered and quantity changed, adjust warehouse and store stock by the delta
      if (order && prevItem && req.body.quantidade !== undefined && (await isOrderStockAlreadyDelivered(order, orderId))) {
        const oldQtyVenda = Number(prevItem.quantidade) || 0;
        const newQtyVenda = Number(req.body.quantidade) || 0;
        const diffVenda = newQtyVenda - oldQtyVenda;
        const prodObj = (prevItem as any).produto;

        if (diffVenda !== 0 && prevItem.produto_id && prodObj) {
          const fatorVenda = Number(prodObj.fator_conversao_venda) || 1;
          const diffBase = diffVenda * fatorVenda;
          const nowIso = new Date().toISOString();
          const storeName = (order as any).user?.name || "Loja";

          const { data: latestProd } = await supabase
            .from("produtos")
            .select("stock_armazem")
            .eq("id", prevItem.produto_id)
            .single();
          const currentStock = latestProd
            ? Number(latestProd.stock_armazem)
            : Number(prodObj.stock_armazem) || 0;

          const newStock = currentStock - diffBase;
          await supabase
            .from("produtos")
            .update({ stock_armazem: newStock })
            .eq("id", prevItem.produto_id);

          await supabase.from("movimentacoes_stock").insert([
            {
              produto_id: prevItem.produto_id,
              user_target_id: order.user_id,
              tipo: diffBase > 0 ? "saida" : "entrada",
              quantidade: Math.abs(diffBase),
              display_qty: Math.abs(diffVenda),
              display_unit: prodObj.unidade_base || "un",
              unidade: prodObj.unidade_base || "un",
              motivo: withStockBalanceTag(
                diffBase > 0
                  ? `Entrega de Pedido #${orderId} para ${storeName} (Ajuste + na edição)`
                  : `REVERSÃO PARCIAL: Ajuste - na edição do Pedido #${orderId} (${storeName})`,
                currentStock,
                newStock
              ),
              user_id: req.user.id,
            },
          ]);

          if (order.user_id) {
            const { data: storeStockExisting } = await supabase
              .from("stock_loja")
              .select("id, quantidade")
              .eq("user_id", order.user_id)
              .eq("produto_id", prevItem.produto_id)
              .maybeSingle();

            if (storeStockExisting) {
              await supabase
                .from("stock_loja")
                .update({
                  quantidade: Math.max(0, Number(storeStockExisting.quantidade) + diffBase),
                  ultima_picagem: nowIso,
                })
                .eq("id", storeStockExisting.id);
            } else if (diffBase > 0) {
              await supabase.from("stock_loja").insert([
                {
                  user_id: order.user_id,
                  produto_id: prevItem.produto_id,
                  quantidade: diffBase,
                  ultima_picagem: nowIso,
                },
              ]);
            }
          }
        }
      }

      // Recalculate order total
      const { data: allItems } = await supabase
        .from("pedido_itens")
        .select("quantidade, preco_unitario, produto:produtos(preco)")
        .eq("pedido_id", orderId);
      if (allItems) {
        const newTotal = allItems.reduce((acc: number, it: any) => {
          const price = Number(it.preco_unitario) || Number(it.produto?.preco) || 0;
          return acc + (Number(it.quantidade || 0) * price);
        }, 0);
        await supabase.from("pedidos").update({ total: newTotal }).eq("id", orderId);
      }

      invalidateOrderAndStockCaches();
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/pedidos/:orderId/itens/:itemId", authenticateToken, clearPedidosCache, async (req: any, res: any) => {
    try {
      const orderId = req.params.orderId;
      const itemId = req.params.itemId;

      // Check if order is delivered or restricted for armazem before deleting item
      const { data: order } = await supabase
        .from("pedidos")
        .select("status, user_id, user:users(name)")
        .eq("id", orderId)
        .single();
      if (order && (order.status === "entregue" || order.status === "concluido" || order.status === "pronto") && req.user.role !== "admin") {
        return res.status(403).json({ error: "Não é possível remover itens de um pedido já entregue." });
      }
      if (order && ["pendente", "processando"].includes(order.status) && req.user.role === "armazem") {
        return res.status(403).json({ error: "Funcionários do armazém não podem remover itens do pedido." });
      }

      const { data: deletedItem } = await supabase
        .from("pedido_itens")
        .select("produto_id, quantidade, produto:produtos(id, stock_armazem, fator_conversao_venda, unidade_base)")
        .eq("id", itemId)
        .maybeSingle();

      const { error } = await supabase.from("pedido_itens").delete().eq("id", itemId);
      if (error) throw error;

      // If order was already delivered, return the removed item's quantity back to warehouse stock
      if (order && deletedItem && (await isOrderStockAlreadyDelivered(order, orderId))) {
        const qtyVenda = Number(deletedItem.quantidade) || 0;
        const prodObj = (deletedItem as any).produto;
        if (qtyVenda > 0 && deletedItem.produto_id && prodObj) {
          const fatorVenda = Number(prodObj.fator_conversao_venda) || 1;
          const qtyBase = qtyVenda * fatorVenda;
          const nowIso = new Date().toISOString();
          const storeName = (order as any).user?.name || "Loja";

          const { data: latestProd } = await supabase
            .from("produtos")
            .select("stock_armazem")
            .eq("id", deletedItem.produto_id)
            .single();
          const currentStock = latestProd
            ? Number(latestProd.stock_armazem)
            : Number(prodObj.stock_armazem) || 0;

          const newStock = currentStock + qtyBase;
          await supabase
            .from("produtos")
            .update({ stock_armazem: newStock })
            .eq("id", deletedItem.produto_id);

          if (order.user_id) {
            const { data: storeStockExisting } = await supabase
              .from("stock_loja")
              .select("id, quantidade")
              .eq("user_id", order.user_id)
              .eq("produto_id", deletedItem.produto_id)
              .maybeSingle();

            if (storeStockExisting) {
              await supabase
                .from("stock_loja")
                .update({
                  quantidade: Math.max(0, Number(storeStockExisting.quantidade) - qtyBase),
                  ultima_picagem: nowIso,
                })
                .eq("id", storeStockExisting.id);
            }
          }

          await supabase.from("movimentacoes_stock").insert([
            {
              produto_id: deletedItem.produto_id,
              user_target_id: order.user_id,
              tipo: "entrada",
              quantidade: qtyBase,
              display_qty: qtyVenda,
              display_unit: prodObj.unidade_base || "un",
              unidade: prodObj.unidade_base || "un",
              motivo: withStockBalanceTag(
                `REVERSÃO: Item removido na edição do Pedido #${orderId} (${storeName})`,
                currentStock,
                newStock
              ),
              user_id: req.user.id,
            },
          ]);
        }
      }

      // Recalculate order total
      const { data: allItems } = await supabase
        .from("pedido_itens")
        .select("quantidade, preco_unitario, produto:produtos(preco)")
        .eq("pedido_id", orderId);
      if (allItems) {
        const newTotal = allItems.reduce((acc: number, it: any) => {
          const price = Number(it.preco_unitario) || Number(it.produto?.preco) || 0;
          return acc + (Number(it.quantidade || 0) * price);
        }, 0);
        await supabase.from("pedidos").update({ total: newTotal }).eq("id", orderId);
      }

      invalidateOrderAndStockCaches();
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/pedidos/:orderId/itens", authenticateToken, clearPedidosCache, async (req: any, res: any) => {
    try {
      const orderId = req.params.orderId;

      // Check if order is delivered before adding item
      const { data: order } = await supabase
        .from("pedidos")
        .select("status, user_id, user:users(name)")
        .eq("id", orderId)
        .single();
      if (order && (order.status === "entregue" || order.status === "concluido" || order.status === "pronto") && req.user.role !== "admin") {
        return res.status(403).json({ error: "Não é possível adicionar itens a um pedido já entregue." });
      }

      const { data: prod } = await supabase
        .from("produtos")
        .select("id, preco, stock_armazem, fator_conversao_venda, unidade_base")
        .eq("id", req.body.produto_id)
        .maybeSingle();

      let precoUnitario = req.body.preco_unitario !== undefined ? req.body.preco_unitario : req.body.preco;
      
      // If price is not provided, 0, or user is not admin, ensure default catalogue price from produtos
      if (precoUnitario === undefined || precoUnitario === null || Number(precoUnitario) === 0 || req.user.role !== "admin") {
        if (prod && prod.preco !== undefined && prod.preco !== null) {
          precoUnitario = Number(prod.preco);
        }
      }

      const finalPrice = Number(precoUnitario) || 0;
      const qtyAdded = Number(req.body.quantidade) || 0;

      const { error } = await supabase.from("pedido_itens").insert([{
          pedido_id: orderId,
          produto_id: req.body.produto_id,
          quantidade: qtyAdded,
          preco_unitario: finalPrice
      }]);
      if (error) throw error;

      // If order is already delivered, deduct the newly added item from warehouse stock and add to store stock
      if (order && prod && qtyAdded > 0 && (await isOrderStockAlreadyDelivered(order, orderId))) {
        const fatorVenda = Number(prod.fator_conversao_venda) || 1;
        const qtyBase = qtyAdded * fatorVenda;
        const currentStock = Number(prod.stock_armazem) || 0;
        const nowIso = new Date().toISOString();
        const storeName = (order as any).user?.name || "Loja";

        const newStock = currentStock - qtyBase;
        await supabase
          .from("produtos")
          .update({ stock_armazem: newStock })
          .eq("id", req.body.produto_id);

        await supabase.from("movimentacoes_stock").insert([
          {
            produto_id: req.body.produto_id,
            user_target_id: order.user_id,
            tipo: "saida",
            quantidade: qtyBase,
            display_qty: qtyAdded,
            display_unit: prod.unidade_base || "un",
            unidade: prod.unidade_base || "un",
            motivo: withStockBalanceTag(
              `Entrega de Pedido #${orderId} para ${storeName} (Item adicionado na edição)`,
              currentStock,
              newStock
            ),
            user_id: req.user.id,
          },
        ]);

        if (order.user_id) {
          const { data: storeStockExisting } = await supabase
            .from("stock_loja")
            .select("id, quantidade")
            .eq("user_id", order.user_id)
            .eq("produto_id", req.body.produto_id)
            .maybeSingle();

          if (storeStockExisting) {
            await supabase
              .from("stock_loja")
              .update({
                quantidade: Number(storeStockExisting.quantidade) + qtyBase,
                ultima_picagem: nowIso,
              })
              .eq("id", storeStockExisting.id);
          } else {
            await supabase.from("stock_loja").insert([
              {
                user_id: order.user_id,
                produto_id: req.body.produto_id,
                quantidade: qtyBase,
                ultima_picagem: nowIso,
              },
            ]);
          }
        }
      }

      // Recalculate order total
      const { data: allItems } = await supabase
        .from("pedido_itens")
        .select("quantidade, preco_unitario")
        .eq("pedido_id", orderId);
        
      if (allItems) {
        const newTotal = allItems.reduce((acc: number, it: any) => acc + (Number(it.quantidade || 0) * Number(it.preco_unitario || 0)), 0);
        await supabase.from("pedidos").update({ total: newTotal }).eq("id", orderId);
      }

      invalidateOrderAndStockCaches();
      res.json({ success: true, preco_unitario: finalPrice });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/analytics/consumo", authenticateToken, async (req: any, res: any) => {
      if (!["admin", "armazem"].includes(req.user.role)) return res.sendStatus(403);

      const month = req.query.month !== undefined ? String(req.query.month) : "";
      const year = req.query.year !== undefined ? String(req.query.year) : "";
      const cacheKey = `admin_analytics_consumo_${month}_${year}`;
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      try {
        const agora = new Date();
        agora.setHours(0, 0, 0, 0);

        const startOfDay = new Date(agora);
        
        const startOfWeek = new Date(agora);
        const day = startOfWeek.getDay();
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
        startOfWeek.setDate(diff);

        const targetYear =
          req.query.year !== undefined ? Number(req.query.year) : agora.getFullYear();
        const targetMonth0 =
          req.query.month !== undefined ? Number(req.query.month) : agora.getMonth();

        const startOfMonth = new Date(targetYear, targetMonth0, 1);
        const endOfMonth = new Date(targetYear, targetMonth0 + 1, 1);

        const targetMonth1 = targetMonth0 + 1;
        const lastDayOfMonth = new Date(Date.UTC(targetYear, targetMonth1, 0)).getUTCDate();
        const startDateStr = `${targetYear}-${String(targetMonth1).padStart(2, "0")}-01`;
        const endDateStr = `${targetYear}-${String(targetMonth1).padStart(2, "0")}-${String(lastDayOfMonth).padStart(2, "0")}`;

        if (startOfWeek < startOfMonth) startOfWeek.setTime(startOfMonth.getTime());
        const startOfPreviousMonth = new Date(startOfMonth.getFullYear(), startOfMonth.getMonth() - 1, 1);

        // Calculate exact minimal date window needed (only current month, previous month, and today)
        const earliestDate = new Date(Math.min(startOfMonth.getTime(), startOfPreviousMonth.getTime(), startOfWeek.getTime(), startOfDay.getTime()));
        const latestDate = new Date(Math.max(endOfMonth.getTime(), agora.getTime() + 86400000));

        // Fetch stores, orders, financial invoices (centro de custo) and legacy expense invoices in parallel
        const [storesRes, ordersRes, finFaturasRes, legFaturasRes] = await Promise.all([
          supabase
            .from("users")
            .select("id, name")
            .eq("role", "loja"),
          supabase
            .from("pedidos")
            .select("id, user_id, total, created_at, pedido_itens(quantidade, preco_unitario, produto:produtos(iva))")
            .in("status", ["pronto", "entregue", "concluido"])
            .gte("created_at", earliestDate.toISOString())
            .lt("created_at", latestDate.toISOString())
            .order("created_at", { ascending: false }),
          fetchFaturasFinanceiro(supabase, {
            startDate: startDateStr,
            endDate: endDateStr,
            includeRelations: false,
          }),
          supabase
            .from("faturas")
            .select("id, tipo, descrição, valor_total")
            .like("tipo", "despesa_%")
            .gte("data_emissao", startDateStr)
            .lte("data_emissao", endDateStr),
        ]);

        if (ordersRes.error) throw ordersRes.error;
        if (storesRes.error) throw storesRes.error;

        const stores = storesRes.data || [];
        const orders = ordersRes.data || [];
        const finFaturas = finFaturasRes.rows || [];
        const legFaturas = (!legFaturasRes.error && Array.isArray(legFaturasRes.data)) ? legFaturasRes.data : [];

        const normalizeStoreKey = (val: unknown) =>
          String(val || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();

        const consumption: any = {};
        const storeIdByNormName = new Map<string, string>();
        
        (stores || []).forEach((store: any) => {
           consumption[store.id] = {
              id: store.id,
              name: store.name || "Loja Desconhecida",
              diario: 0,
              semanal: 0,
              mensal: 0,
              mensal_sem_iva: 0,
              despesasMensal: 0,
              mesAnterior: 0,
              totalHistorico: 0,
              numPedidos: 0,
           };
           const normName = normalizeStoreKey(store.name);
           if (normName && !storeIdByNormName.has(normName)) {
             storeIdByNormName.set(normName, String(store.id));
           }
        });

        (orders || []).forEach((order: any) => {
          const storeId = order.user_id;
          if (!consumption[storeId]) {
            consumption[storeId] = {
              id: storeId,
              name: "Loja " + storeId,
              diario: 0,
              semanal: 0,
              mensal: 0,
              mensal_sem_iva: 0,
              despesasMensal: 0,
              mesAnterior: 0,
              totalHistorico: 0,
              numPedidos: 0,
            };
          }

          const orderDate = new Date(order.created_at);
          
          let total = Number(order.total) || 0;
          let sumIva = 0;
          (order.pedido_itens || []).forEach((item: any) => {
              const qty = Number(item.quantidade) || 0;
              const preco = Number(item.preco_unitario || 0);
              const liq = qty * preco;
              const ivaPerc = Number(item.produto?.iva || 0);
              sumIva += liq * (ivaPerc / 100);
          });
          total += sumIva;

          const totalSemIva = Number(order.total) || 0;
          
          if (orderDate >= startOfDay) consumption[storeId].diario += total;
          if (orderDate >= startOfWeek) consumption[storeId].semanal += total;
          
          // Use specific month for mensal if queried, otherwise current month
          if (orderDate >= startOfMonth && orderDate < endOfMonth) {
              consumption[storeId].mensal += total;
              consumption[storeId].mensal_sem_iva += totalSemIva;
              consumption[storeId].numPedidos += 1;
          }
          
          // Total historico
          consumption[storeId].totalHistorico += total;

          if (orderDate >= startOfPreviousMonth && orderDate < startOfMonth) {
              consumption[storeId].mesAnterior += total;
          }
        });

        const seenExpenseIds = new Set<string>();

        // 1. Somar custos das faturas do Financeiro por Centro de Custo / Loja
        finFaturas.forEach((f: any) => {
          if (
            !f ||
            f.status_pagamento === "em_conferencia" ||
            f.tipo === "entrada_stock" ||
            f.tipo === "compra"
          ) {
            return;
          }
          const val = Number(f.valor_total || 0);
          if (val <= 0) return;

          const fLojaId = f.loja_id ? String(f.loja_id).trim() : "";
          const fCentroCusto = f.centro_custo ? String(f.centro_custo).trim() : "";

          let targetStoreId = "";
          if (fLojaId && consumption[fLojaId]) {
            targetStoreId = fLojaId;
          } else if (fCentroCusto) {
            const matchedId = storeIdByNormName.get(normalizeStoreKey(fCentroCusto));
            if (matchedId && consumption[matchedId]) {
              targetStoreId = matchedId;
            }
          }

          if (targetStoreId && consumption[targetStoreId]) {
            if (f.id) seenExpenseIds.add(String(f.id));
            consumption[targetStoreId].despesasMensal =
              Math.round((consumption[targetStoreId].despesasMensal + val) * 100) / 100;
          }
        });

        // 2. Fallback para despesas legadas (tipo 'despesa_%') não incluídas no financeiro
        legFaturas.forEach((f: any) => {
          if (!f || (f.id && seenExpenseIds.has(String(f.id)))) return;
          if (f.tipo && f.tipo.startsWith("despesa_") && f.descrição) {
            try {
              const desc = typeof f.descrição === "string" ? JSON.parse(f.descrição) : f.descrição;
              const storeId = desc?.loja_id ? String(desc.loja_id).trim() : "";
              const val = Number(f.valor_total || 0);
              if (storeId && consumption[storeId] && val > 0) {
                consumption[storeId].despesasMensal =
                  Math.round((consumption[storeId].despesasMensal + val) * 100) / 100;
              }
            } catch (e) {}
          }
        });

        const result = Object.values(consumption).map((c: any) => ({
          ...c,
          mediaPedido: c.numPedidos > 0 ? (c.mensal / c.numPedidos).toFixed(2) : 0,
        }));

        cache.set(cacheKey, result, 60); // Cache for 60 seconds
        res.json(result);
      } catch (error: any) {
        console.error("Erro ao processar consumo:", error);
        res.status(500).json({ error: error.message });
      }
  });

  // Administracao Tiro / Produtos Giro -> "Termômetro de Giro"
  app.get("/api/admin/giro", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.sendStatus(403);
    try {
      const lojaIdFilter =
        req.query?.loja_id && req.query.loja_id !== "all"
          ? String(req.query.loja_id)
          : null;

      // Pega pedidos entregues (ou últimos pedidos normais) sob demanda conforme filtro
      let query = supabase
        .from("pedidos")
        .select(`
          id, user_id, 
          loja:users(name), 
          created_at, 
          status,
          pedido_itens (produto_id, quantidade, produto:produtos(nome, imagem_url, unidade_base, iva))
        `)
        .in("status", ["pendente", "processando", "entregue_parcial", "entregue", "cancelado", "concluido"])
        .order("created_at", { ascending: false })
        .limit(2000);

      if (lojaIdFilter) {
        query = query.eq("user_id", lojaIdFilter);
      }

      const { data: pedidos, error } = await query;

      if (error) throw error;

      // Group by (loja_id, produto_id)
      const logs = new Map<string, any[]>();
      
      for (const p of pedidos || []) {
        if (!p.loja || p.status === "cancelado") continue;
        const lojaId = p.user_id;
        const lojaNome = p.loja.name;
        
        const originalDate = new Date(p.created_at);
        const dataPedido = new Date(originalDate);
        
        for (const item of p.pedido_itens || []) {
          const key = `${lojaId}_${item.produto_id}`;
          if (!logs.has(key)) logs.set(key, []);
          logs.get(key)!.push({
            lojaNome,
            produto_id: item.produto_id,
            produto_nome: item.produto?.nome || `Produto #${item.produto_id}`,
            produto_img: item.produto?.imagem_url,
            unidade: item.produto?.unidade_base || "un",
            quantidade: item.quantidade,
            data: dataPedido
          });
        }
      }

      const results = [];
      const agora = new Date();
      agora.setHours(0,0,0,0);
      
      const startOfDay = new Date(agora);
      
      const startOfWeek = new Date(agora);
      const day = startOfWeek.getDay();
      const diff = startOfWeek.getDate() - day + (day == 0 ? -6 : 1); // adjust when day is sunday
      startOfWeek.setDate(diff);

      const startOfMonth = new Date(agora.getFullYear(), agora.getMonth(), 1);
      if (startOfWeek < startOfMonth) startOfWeek.setTime(startOfMonth.getTime());
      const startOfYear = new Date(agora.getFullYear(), 0, 1);

      for (const [key, orders] of logs.entries()) {
        const sorted = orders.sort((a, b) => b.data.getTime() - a.data.getTime());
        const lastOrder = sorted[0];
        const totalQty = sorted.reduce((sum, o) => sum + o.quantidade, 0);

        let total_dia = 0;
        let total_semana = 0;
        let total_mes = 0;
        let total_ano = 0;
        const totals_by_month: Record<string, number> = {};

        for (const o of sorted) {
          if (o.data >= startOfDay) total_dia += o.quantidade;
          if (o.data >= startOfWeek) total_semana += o.quantidade;
          if (o.data >= startOfMonth) total_mes += o.quantidade;
          if (o.data >= startOfYear) total_ano += o.quantidade;
          
          const monthKey = `${o.data.getFullYear()}-${String(o.data.getMonth() + 1).padStart(2, '0')}`;
          totals_by_month[monthKey] = (totals_by_month[monthKey] || 0) + o.quantidade;
        }

        let velocidade_un_dia = 0;
        const dias_desde_utlimo = Math.floor((agora.getTime() - lastOrder.data.getTime()) / (1000 * 60 * 60 * 24));
        
        if (sorted.length > 1) {
           const firstOrder = sorted[sorted.length - 1];
           const diffMs = agora.getTime() - firstOrder.data.getTime();
           let diffDias = Math.max(1, diffMs / (1000 * 60 * 60 * 24));
           velocidade_un_dia = totalQty / diffDias;
        } else {
           // Se só tem 1 pedido, usamos os dias desde esse pedido
           let diffDias = Math.max(1, dias_desde_utlimo);
           velocidade_un_dia = lastOrder.quantidade / diffDias;
        }

        let status = "normal";
        let mensagem = "";

        if (dias_desde_utlimo > 30) {
           status = "cold";
           mensagem = `Produto #${lastOrder.produto_id} não gira há ${dias_desde_utlimo} dias. O WMS enviou ${lastOrder.quantidade} ${lastOrder.unidade} na última vez, e não houve reposição. Considere transferir para outra loja.`;
        } else if (velocidade_un_dia > 20) {
           status = "hot";
           mensagem = `Alto Consumo: ${velocidade_un_dia.toFixed(1)} ${lastOrder.unidade} por dia. As lojas estão repuxando rapidamente do WMS. Reforce o stock!`;
        } else if (velocidade_un_dia < 0.5 && dias_desde_utlimo <= 30 && sorted.length > 1) {
           status = "cold";
           mensagem = `Estacionado: Os pedidos são frequentes mas em quantidades minúsculas. Pode estar encalhado na loja.`;
        }

        const splitKey = key.split("_");
        const loja_id = splitKey[0];
        
        results.push({
          loja_id: loja_id,
          loja_nome: lastOrder.lojaNome,
          produto_id: lastOrder.produto_id,
          produto_nome: lastOrder.produto_nome,
          produto_img: lastOrder.produto_img,
          velocidade: velocidade_un_dia,
          ultimo_pedido_qty: lastOrder.quantidade,
          total_qty: totalQty,
          total_dia: total_dia,
          total_semana: total_semana,
          total_mes: total_mes,
          total_ano: total_ano,
          totals_by_month: totals_by_month,
          numero_pedidos: sorted.length,
          dias_desde_pedido: dias_desde_utlimo,
          status,
          mensagem_alerta: mensagem
        });
      }
      
      results.sort((a, b) => b.velocidade - a.velocidade);

      res.json(results);
    } catch (error: any) {
      console.error("Erro no giro", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Notifications
  app.get("/api/notificacoes", authenticateToken, async (req: any, res) => {
    try {
      const { data: rows, error } = await supabase
        .from("notificacoes")
        .select("*")
        .eq("user_id", req.user.id)
        .order("created_at", { ascending: false })
        .limit(50); // Increased limit to 50 for better UX

      if (error) {
        console.error("Supabase error in GET /api/notificacoes:", error);
        throw error;
      }
      res.json(rows);
    } catch (error: any) {
      console.error("Detailed error in GET /api/notificacoes:", error);
      res
        .status(500)
        .json({
          error: "Erro ao buscar notificações",
          message: error.message || String(error),
          details: error.details,
          hint: error.hint,
          code: error.code
        });
    }
  });

  app.put("/api/notificacoes/:id/read", authenticateToken, async (req: any, res) => {
    try {
      const { error } = await supabase
        .from("notificacoes")
        .update({ lida: true })
        .eq("id", req.params.id)
        .eq("user_id", req.user.id);

      if (error) throw error;
      res.json({ message: "Notificação marcada como lida" });
    } catch (error: any) {
      console.error("Erro ao marcar notificação como lida:", error);
      res.status(500).json({ error: "Erro ao marcar notificação como lida" });
    }
  });

  app.get("/api/admin/notificacoes", authenticateToken, async (req: any, res) => {
    if (!["admin", "armazem"].includes(req.user.role)) return res.sendStatus(403);
    try {
      const { data: rows, error } = await supabase
        .from("notificacoes")
        .select("*, users(name)")
        .order("created_at", { ascending: false })
        .limit(200); // Limit to last 200 to prevent performance issues

      if (error) throw error;
      res.json(rows);
    } catch (error: any) {
      console.error("Erro ao buscar notificações admin:", error);
      res.status(500).json({ error: "Erro ao buscar notificações" });
    }
  });

  app.post("/api/admin/notificacoes", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin" && req.user.role !== "armazem") return res.sendStatus(403);
    const { titulo, mensagem, lojas_ids } = req.body;

    try {
      let targetStoreIds = lojas_ids;

      if (!lojas_ids || lojas_ids.length === 0) {
        // Global notification -> fetch all stores
        const { data: stores, error: storesError } = await supabase
          .from("users")
          .select("id")
          .eq("role", "loja");
        
        if (storesError) throw storesError;
        targetStoreIds = stores.map((s: any) => s.id);
      }

      if (targetStoreIds.length === 0) {
        return res.json({ message: "Nenhuma loja encontrada para notificar." });
      }

      const insertData = targetStoreIds.map((id: string) => ({
        titulo,
        mensagem,
        user_id: id,
        lida: false,
      }));

      const { error } = await supabase.from("notificacoes").insert(insertData);

      if (error) throw error;
      res.json({ message: "Notificação(ões) enviada(s) com sucesso" });
    } catch (error: any) {
      console.error("Erro ao enviar notificações:", error);
      res.status(500).json({ error: "Erro ao enviar notificações" });
    }
  });

}
