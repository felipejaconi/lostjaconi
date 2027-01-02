import fs from "fs";
import path from "path";

export interface StoreGoal {
  lojaId: string;
  metaVendas: number;
  metaFoodCostPct: number;
  metaResultado: number;
  metaMaxAtrasoDias: number;
  observacao?: string;
}

export interface GerenteGoalsState {
  metasPorLoja: Record<string, StoreGoal>;
  metasPorMes: Record<string, Record<string, StoreGoal>>;
  updatedAt: string;
}

const STORAGE_PATH = "config/gerente_goals.json";
const LOCAL_FILE_PATH = path.join(process.cwd(), "gerente_goals.json");
const CACHE_KEY = "gerente_goals_state";

function emptyState(): GerenteGoalsState {
  return {
    metasPorLoja: {},
    metasPorMes: {},
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeGoal(lojaId: string, raw: any): StoreGoal {
  const num = (v: any, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    lojaId: String(lojaId),
    metaVendas: Math.max(0, Math.round(num(raw?.metaVendas, 0) * 100) / 100),
    metaFoodCostPct: Math.min(100, Math.max(0, Math.round(num(raw?.metaFoodCostPct, 35) * 10) / 10)),
    metaResultado: Math.round(num(raw?.metaResultado, 0) * 100) / 100,
    metaMaxAtrasoDias: Math.max(0, Math.round(num(raw?.metaMaxAtrasoDias, 15))),
    observacao: typeof raw?.observacao === "string" ? raw.observacao.trim().slice(0, 240) : "",
  };
}

function sanitizeGoalMap(raw: any): Record<string, StoreGoal> {
  const out: Record<string, StoreGoal> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [lojaId, val] of Object.entries(raw)) {
    if (!lojaId) continue;
    out[lojaId] = sanitizeGoal(lojaId, val);
  }
  return out;
}

function normalizeState(raw: any): GerenteGoalsState {
  if (!raw || typeof raw !== "object") return emptyState();
  const metasPorMes: Record<string, Record<string, StoreGoal>> = {};
  if (raw.metasPorMes && typeof raw.metasPorMes === "object") {
    for (const [monthKey, map] of Object.entries(raw.metasPorMes)) {
      if (/^\d{4}-\d{2}$/.test(monthKey)) {
        metasPorMes[monthKey] = sanitizeGoalMap(map);
      }
    }
  }
  return {
    metasPorLoja: sanitizeGoalMap(raw.metasPorLoja),
    metasPorMes,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

function readLocalFile(): GerenteGoalsState | null {
  try {
    if (fs.existsSync(LOCAL_FILE_PATH)) {
      const raw = fs.readFileSync(LOCAL_FILE_PATH, "utf8");
      return normalizeState(JSON.parse(raw));
    }
  } catch (err) {
    console.warn("Aviso ao ler gerente_goals.json local:", err);
  }
  return null;
}

function writeLocalFile(state: GerenteGoalsState): void {
  try {
    fs.writeFileSync(LOCAL_FILE_PATH, JSON.stringify(state, null, 2), "utf8");
  } catch (err) {
    console.warn("Aviso ao gravar gerente_goals.json local:", err);
  }
}

export async function getGoalsState(supabase: any, cache: any): Promise<GerenteGoalsState> {
  if (cache) {
    const cached = cache.get(CACHE_KEY);
    if (cached && typeof cached === "object") {
      return cached as GerenteGoalsState;
    }
  }

  const localState = readLocalFile();
  let remoteState: GerenteGoalsState | null = null;

  if (supabase && process.env.SUPABASE_URL) {
    try {
      const { data, error } = await supabase.storage
        .from("uploads")
        .download(STORAGE_PATH);
      if (!error && data) {
        const text = await data.text();
        remoteState = normalizeState(JSON.parse(text));
      }
    } catch {
      // Fallback para ficheiro local
    }
  }

  let chosen: GerenteGoalsState;
  if (localState && remoteState) {
    const tLocal = new Date(localState.updatedAt || 0).getTime();
    const tRemote = new Date(remoteState.updatedAt || 0).getTime();
    chosen = tLocal >= tRemote ? localState : remoteState;
  } else {
    chosen = remoteState || localState || emptyState();
  }

  if (cache) cache.set(CACHE_KEY, chosen, 300);
  return chosen;
}

async function persistGoalsState(
  state: GerenteGoalsState,
  supabase: any,
  cache: any
): Promise<void> {
  if (cache) cache.set(CACHE_KEY, state, 300);
  writeLocalFile(state);

  if (supabase && process.env.SUPABASE_URL) {
    try {
      await supabase.storage
        .from("uploads")
        .upload(STORAGE_PATH, Buffer.from(JSON.stringify(state, null, 2), "utf8"), {
          contentType: "application/json",
          upsert: true,
        });
    } catch (err) {
      console.warn("Aviso ao sincronizar gerente_goals no Supabase Storage:", err);
    }
  }
}

export async function saveStoreGoals(
  payload: { monthKey?: string; metasPorLoja: Record<string, StoreGoal> },
  supabase: any,
  cache: any
): Promise<GerenteGoalsState> {
  const current = await getGoalsState(supabase, cache);
  const cleanMap = sanitizeGoalMap(payload.metasPorLoja);
  const now = new Date().toISOString();

  const next: GerenteGoalsState = {
    metasPorLoja: { ...current.metasPorLoja, ...cleanMap },
    metasPorMes: { ...current.metasPorMes },
    updatedAt: now,
  };

  if (payload.monthKey && /^\d{4}-\d{2}$/.test(payload.monthKey)) {
    next.metasPorMes[payload.monthKey] = cleanMap;
  }

  await persistGoalsState(next, supabase, cache);
  return next;
}
