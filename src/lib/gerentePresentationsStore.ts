import fs from "fs";
import path from "path";
import crypto from "crypto";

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

const STORAGE_PATH = "config/gerente_presentations.json";
const LOCAL_FILE_PATH = path.join(process.cwd(), "gerente_presentations.json");
const CACHE_KEY = "gerente_presentations_list";

function readLocalFile(): ExecutivePresentation[] {
  try {
    if (fs.existsSync(LOCAL_FILE_PATH)) {
      const raw = fs.readFileSync(LOCAL_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as ExecutivePresentation[];
      }
    }
  } catch (err) {
    console.warn("Aviso ao ler gerente_presentations.json local:", err);
  }
  return [];
}

function writeLocalFile(list: ExecutivePresentation[]): void {
  try {
    fs.writeFileSync(LOCAL_FILE_PATH, JSON.stringify(list, null, 2), "utf8");
  } catch (err) {
    console.warn("Aviso ao gravar gerente_presentations.json local:", err);
  }
}

export async function listPresentations(
  supabase: any,
  cache: any
): Promise<ExecutivePresentation[]> {
  if (cache) {
    const cached = cache.get(CACHE_KEY);
    if (Array.isArray(cached)) {
      return cached as ExecutivePresentation[];
    }
  }

  const localData = readLocalFile();
  let remoteData: ExecutivePresentation[] = [];

  if (supabase && process.env.SUPABASE_URL) {
    try {
      const { data, error } = await supabase.storage
        .from("uploads")
        .download(STORAGE_PATH);
      if (!error && data) {
        const text = await data.text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          remoteData = parsed as ExecutivePresentation[];
        }
      }
    } catch {
      // Fallback para ficheiro local
    }
  }

  const mergedMap = new Map<string, ExecutivePresentation>();
  for (const item of remoteData) {
    if (item && item.id) mergedMap.set(String(item.id), item);
  }
  for (const item of localData) {
    if (!item || !item.id) continue;
    const id = String(item.id);
    const existing = mergedMap.get(id);
    if (!existing) {
      mergedMap.set(id, item);
    } else {
      const tLocal = new Date(item.updatedAt || item.createdAt || 0).getTime();
      const tRemote = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      if (tLocal >= tRemote) mergedMap.set(id, item);
    }
  }

  const list = Array.from(mergedMap.values()).sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() -
      new Date(a.updatedAt || a.createdAt || 0).getTime()
  );

  if (cache) cache.set(CACHE_KEY, list, 300);
  return list;
}

async function persistPresentations(
  list: ExecutivePresentation[],
  supabase: any,
  cache: any
): Promise<void> {
  const sorted = [...list].sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() -
      new Date(a.updatedAt || a.createdAt || 0).getTime()
  );
  if (cache) cache.set(CACHE_KEY, sorted, 300);
  writeLocalFile(sorted);

  if (supabase && process.env.SUPABASE_URL) {
    try {
      await supabase.storage
        .from("uploads")
        .upload(STORAGE_PATH, Buffer.from(JSON.stringify(sorted, null, 2), "utf8"), {
          contentType: "application/json",
          upsert: true,
        });
    } catch (err) {
      console.warn("Aviso ao sincronizar gerente_presentations no Supabase Storage:", err);
    }
  }
}

export async function createPresentation(
  payload: Partial<ExecutivePresentation>,
  authorName: string,
  supabase: any,
  cache: any
): Promise<ExecutivePresentation> {
  const list = await listPresentations(supabase, cache);
  const now = new Date().toISOString();
  const created: ExecutivePresentation = {
    id: crypto.randomUUID(),
    title: String(payload.title || "Apresentação Executiva").trim().slice(0, 140),
    subtitle: String(payload.subtitle || "").trim().slice(0, 220),
    periodLabel: String(payload.periodLabel || "").trim().slice(0, 80),
    startDate: payload.startDate ? String(payload.startDate).slice(0, 10) : undefined,
    endDate: payload.endDate ? String(payload.endDate).slice(0, 10) : undefined,
    author: authorName || "Gerente Geral",
    createdAt: now,
    updatedAt: now,
    slides: Array.isArray(payload.slides) ? payload.slides.slice(0, 40) : [],
  };

  list.unshift(created);
  await persistPresentations(list, supabase, cache);
  return created;
}

export async function updatePresentation(
  id: string,
  payload: Partial<ExecutivePresentation>,
  supabase: any,
  cache: any
): Promise<ExecutivePresentation | null> {
  const list = await listPresentations(supabase, cache);
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const existing = list[idx];
  const updated: ExecutivePresentation = {
    ...existing,
    title:
      payload.title !== undefined
        ? String(payload.title).trim().slice(0, 140) || existing.title
        : existing.title,
    subtitle:
      payload.subtitle !== undefined
        ? String(payload.subtitle).trim().slice(0, 220)
        : existing.subtitle,
    periodLabel:
      payload.periodLabel !== undefined
        ? String(payload.periodLabel).trim().slice(0, 80)
        : existing.periodLabel,
    startDate: payload.startDate !== undefined ? payload.startDate : existing.startDate,
    endDate: payload.endDate !== undefined ? payload.endDate : existing.endDate,
    slides: Array.isArray(payload.slides)
      ? payload.slides.slice(0, 40)
      : existing.slides,
    updatedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  await persistPresentations(list, supabase, cache);
  return updated;
}

export async function deletePresentation(
  id: string,
  supabase: any,
  cache: any
): Promise<boolean> {
  const list = await listPresentations(supabase, cache);
  const next = list.filter((p) => p.id !== id);
  if (next.length === list.length) return false;
  await persistPresentations(next, supabase, cache);
  return true;
}
