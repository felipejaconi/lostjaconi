import fs from "fs";
import path from "path";

interface FaturaExactQtyRecord {
  updated_at: string;
  items: Record<string, number>;
}

type FaturaExactQtyMap = Record<string, FaturaExactQtyRecord>;

const STORAGE_PATH = "config/fatura_itens_exact_qty.json";
const LOCAL_FILE_PATH = path.join(process.cwd(), "fatura_itens_exact_qty.json");
const CACHE_KEY = "fatura_itens_exact_qty_map";
const MAX_FATURAS_TO_KEEP = 2000;

function readLocalFile(): FaturaExactQtyMap {
  try {
    if (fs.existsSync(LOCAL_FILE_PATH)) {
      const raw = fs.readFileSync(LOCAL_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as FaturaExactQtyMap;
      }
    }
  } catch (err) {
    console.warn("Aviso ao ler fatura_itens_exact_qty.json local:", err);
  }
  return {};
}

function writeLocalFile(data: FaturaExactQtyMap): void {
  try {
    fs.writeFileSync(LOCAL_FILE_PATH, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    console.warn("Aviso ao gravar fatura_itens_exact_qty.json local:", err);
  }
}

function pruneOldEntries(map: FaturaExactQtyMap): FaturaExactQtyMap {
  const entries = Object.entries(map);
  if (entries.length <= MAX_FATURAS_TO_KEEP) return map;
  entries.sort((a, b) => {
    const tA = new Date(a[1]?.updated_at || 0).getTime();
    const tB = new Date(b[1]?.updated_at || 0).getTime();
    return tB - tA;
  });
  const pruned: FaturaExactQtyMap = {};
  for (const [k, v] of entries.slice(0, MAX_FATURAS_TO_KEEP)) {
    pruned[k] = v;
  }
  return pruned;
}

export async function getFaturaExactQtyMap(
  supabase: any,
  cache: any
): Promise<FaturaExactQtyMap> {
  if (cache) {
    const cached = cache.get(CACHE_KEY);
    if (cached && typeof cached === "object") {
      return cached as FaturaExactQtyMap;
    }
  }

  const localData = readLocalFile();
  let storageData: FaturaExactQtyMap = {};

  if (supabase && process.env.SUPABASE_URL) {
    try {
      const { data, error } = await supabase.storage.from("uploads").download(STORAGE_PATH);
      if (!error && data) {
        const text = await data.text();
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          storageData = parsed as FaturaExactQtyMap;
        }
      }
    } catch {
      // Fallback para ficheiro local se não existir ainda no bucket
    }
  }

  const merged: FaturaExactQtyMap = { ...storageData };
  for (const [fatId, localRec] of Object.entries(localData)) {
    const remoteRec = merged[fatId];
    if (!remoteRec) {
      merged[fatId] = localRec;
    } else {
      const tLocal = new Date(localRec?.updated_at || 0).getTime();
      const tRemote = new Date(remoteRec?.updated_at || 0).getTime();
      if (tLocal >= tRemote) {
        merged[fatId] = localRec;
      }
    }
  }

  if (cache) {
    cache.set(CACHE_KEY, merged, 600);
  }
  return merged;
}

async function persistFaturaExactQtyMap(
  map: FaturaExactQtyMap,
  supabase: any,
  cache: any
): Promise<void> {
  const cleanMap = pruneOldEntries(map);
  if (cache) {
    cache.set(CACHE_KEY, cleanMap, 600);
  }
  writeLocalFile(cleanMap);

  if (supabase && process.env.SUPABASE_URL) {
    try {
      await supabase.storage
        .from("uploads")
        .upload(STORAGE_PATH, Buffer.from(JSON.stringify(cleanMap, null, 2), "utf8"), {
          contentType: "application/json",
          upsert: true,
        });
    } catch (err) {
      console.warn("Aviso ao sincronizar fatura_itens_exact_qty no Supabase Storage:", err);
    }
  }
}

export async function saveFaturaExactQuantities(
  faturaId: string | number,
  entries: Array<{ id: string | number; quantidade: number }>,
  supabase: any,
  cache: any
): Promise<void> {
  if (!faturaId) return;
  const current = await getFaturaExactQtyMap(supabase, cache);
  const key = String(faturaId);

  const itemsMap: Record<string, number> = {};
  let hasDecimal = false;

  for (const entry of entries || []) {
    if (!entry?.id) continue;
    const num = Number(entry.quantidade);
    if (!Number.isFinite(num)) continue;
    const exact = Math.round(num * 10000) / 10000;
    itemsMap[String(entry.id)] = exact;
    if (Math.abs(exact - Math.round(exact)) > 1e-6) {
      hasDecimal = true;
    }
  }

  if (hasDecimal && Object.keys(itemsMap).length > 0) {
    current[key] = {
      updated_at: new Date().toISOString(),
      items: itemsMap,
    };
    await persistFaturaExactQtyMap(current, supabase, cache);
  } else if (current[key]) {
    delete current[key];
    await persistFaturaExactQtyMap(current, supabase, cache);
  }
}

export async function removeFaturaExactQuantities(
  faturaId: string | number,
  supabase: any,
  cache: any
): Promise<void> {
  if (!faturaId) return;
  const current = await getFaturaExactQtyMap(supabase, cache);
  const key = String(faturaId);
  if (current[key]) {
    delete current[key];
    await persistFaturaExactQtyMap(current, supabase, cache);
  }
}

export async function enrichFaturaItemsWithExactQty<T extends Record<string, any>>(
  faturaId: string | number,
  items: T[],
  supabase: any,
  cache: any
): Promise<T[]> {
  if (!faturaId || !Array.isArray(items) || items.length === 0) return items;
  const qtyMap = await getFaturaExactQtyMap(supabase, cache);
  const record = qtyMap[String(faturaId)];
  if (!record || !record.items) return items;

  return items.map((it) => {
    const exact = it?.id != null ? record.items[String(it.id)] : undefined;
    if (typeof exact === "number" && Number.isFinite(exact)) {
      return { ...it, quantidade: exact };
    }
    return it;
  });
}

export async function enrichFaturasWithExactQty<T extends Record<string, any>>(
  faturas: T[],
  supabase: any,
  cache: any
): Promise<T[]> {
  if (!Array.isArray(faturas) || faturas.length === 0) return faturas;
  const qtyMap = await getFaturaExactQtyMap(supabase, cache);
  if (!qtyMap || Object.keys(qtyMap).length === 0) return faturas;

  return faturas.map((fat) => {
    const record = fat?.id != null ? qtyMap[String(fat.id)] : undefined;
    if (!record || !record.items || !Array.isArray(fat.fatura_itens)) return fat;

    return {
      ...fat,
      fatura_itens: fat.fatura_itens.map((it: any) => {
        const exact = it?.id != null ? record.items[String(it.id)] : undefined;
        if (typeof exact === "number" && Number.isFinite(exact)) {
          return { ...it, quantidade: exact };
        }
        return it;
      }),
    };
  });
}
