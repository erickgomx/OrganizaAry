import {
  LIGHTROOM_INSTALLER_PATH,
  LIGHTROOM_PROTOCOL_URI,
  LIGHTROOM_SETUP_STEPS,
} from "@/lib/lightroom-protocol";

export { LIGHTROOM_INSTALLER_PATH, LIGHTROOM_PROTOCOL_URI, LIGHTROOM_SETUP_STEPS };

export const DEFAULT_GEMINI_URL = "https://gemini.google.com/app";
export const DEFAULT_DRIVE_URL = "https://drive.google.com/drive/my-drive";

export const QUICK_TOOLS_CONFIG_STORAGE_KEY = "organizaary:quick-tools-config:v1";
export const QUICK_CHECKLISTS_STORAGE_KEY = "organizaary:quick-checklists:v1";

export interface QuickToolsConfig {
  geminiUrl: string;
  driveUrl: string;
  lightroomUri: string;
}

export interface QuickChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface QuickChecklist {
  id: string;
  title: string;
  items: QuickChecklistItem[];
}

export const DEFAULT_QUICK_TOOLS_CONFIG: QuickToolsConfig = {
  geminiUrl: DEFAULT_GEMINI_URL,
  driveUrl: DEFAULT_DRIVE_URL,
  lightroomUri: LIGHTROOM_PROTOCOL_URI,
};

export const DEFAULT_QUICK_CHECKLISTS: QuickChecklist[] = [
  {
    id: "edicao-lightroom-drive",
    title: "Edição Lightroom → Drive",
    items: [
      { id: "lr-1", text: "Importar RAW no Lightroom Classic", done: false },
      { id: "lr-2", text: "Fazer seleção das fotos", done: false },
      { id: "lr-3", text: "Tratar e aplicar preset", done: false },
      { id: "lr-4", text: "Exportar em alta resolução", done: false },
      { id: "lr-5", text: "Subir pasta final no Google Drive", done: false },
      { id: "lr-6", text: "Enviar link de entrega no WhatsApp", done: false },
    ],
  },
  {
    id: "pre-evento-captacao",
    title: "Pré-Evento / Captação",
    items: [
      { id: "pre-1", text: "Conferir baterias e cartões SD", done: false },
      { id: "pre-2", text: "Limpar lentes e checar backup", done: false },
      { id: "pre-3", text: "Confirmar horário e local com cliente", done: false },
    ],
  },
];

function cloneDefaultChecklists(): QuickChecklist[] {
  return DEFAULT_QUICK_CHECKLISTS.map((list) => ({
    ...list,
    items: list.items.map((item) => ({ ...item })),
  }));
}

const ALLOWED_LIGHTROOM_PROTOCOLS = ["organizaary-lr://", "lightroom://"] as const;

export function sanitizeWebUrl(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Bloqueia explicitamente qualquer esquema diferente de http:// ou https:// (ex: javascript:, data:, vbscript:)
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return fallback;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function sanitizeLightroomUri(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001f\u007f\s]/.test(trimmed)) {
    return LIGHTROOM_PROTOCOL_URI;
  }

  const lower = trimmed.toLowerCase();
  const isAllowed = ALLOWED_LIGHTROOM_PROTOCOLS.some((prefix) =>
    lower.startsWith(prefix)
  );
  return isAllowed ? trimmed : LIGHTROOM_PROTOCOL_URI;
}

export function normalizeQuickToolsConfig(
  input?: Partial<QuickToolsConfig> | null
): QuickToolsConfig {
  if (!input || typeof input !== "object") {
    return { ...DEFAULT_QUICK_TOOLS_CONFIG };
  }

  return {
    geminiUrl:
      typeof input.geminiUrl === "string"
        ? sanitizeWebUrl(input.geminiUrl, DEFAULT_GEMINI_URL)
        : DEFAULT_GEMINI_URL,
    driveUrl:
      typeof input.driveUrl === "string"
        ? sanitizeWebUrl(input.driveUrl, DEFAULT_DRIVE_URL)
        : DEFAULT_DRIVE_URL,
    lightroomUri:
      typeof input.lightroomUri === "string"
        ? sanitizeLightroomUri(input.lightroomUri)
        : LIGHTROOM_PROTOCOL_URI,
  };
}

function isValidChecklistItem(value: unknown): value is QuickChecklistItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    item.id.length > 0 &&
    typeof item.text === "string" &&
    item.text.trim().length > 0 &&
    typeof item.done === "boolean"
  );
}

function isValidChecklist(value: unknown): value is QuickChecklist {
  if (!value || typeof value !== "object") return false;
  const list = value as Record<string, unknown>;
  return (
    typeof list.id === "string" &&
    list.id.length > 0 &&
    typeof list.title === "string" &&
    list.title.trim().length > 0 &&
    Array.isArray(list.items)
  );
}

export function loadQuickToolsConfig(): QuickToolsConfig {
  if (typeof window === "undefined") {
    return { ...DEFAULT_QUICK_TOOLS_CONFIG };
  }

  try {
    const raw = window.localStorage.getItem(QUICK_TOOLS_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_QUICK_TOOLS_CONFIG };
    const parsed = JSON.parse(raw) as Partial<QuickToolsConfig>;
    return normalizeQuickToolsConfig(parsed);
  } catch {
    return { ...DEFAULT_QUICK_TOOLS_CONFIG };
  }
}

export function loadQuickChecklists(): QuickChecklist[] {
  if (typeof window === "undefined") {
    return cloneDefaultChecklists();
  }

  try {
    const raw = window.localStorage.getItem(QUICK_CHECKLISTS_STORAGE_KEY);
    if (!raw) return cloneDefaultChecklists();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneDefaultChecklists();
    }

    const validLists: QuickChecklist[] = parsed
      .filter(isValidChecklist)
      .map((list) => ({
        id: list.id,
        title: list.title.trim(),
        items: list.items.filter(isValidChecklistItem).map((item) => ({
          id: item.id,
          text: item.text.trim(),
          done: item.done,
        })),
      }));

    return validLists.length > 0 ? validLists : cloneDefaultChecklists();
  } catch {
    return cloneDefaultChecklists();
  }
}

// Lightweight client-side store cache for useSyncExternalStore (avoids SSR hydration mismatches)
const listeners = new Set<() => void>();
let cachedConfigRaw: string | null | undefined = undefined;
let cachedConfigValue: QuickToolsConfig = DEFAULT_QUICK_TOOLS_CONFIG;
let cachedChecklistsRaw: string | null | undefined = undefined;
let cachedChecklistsValue: QuickChecklist[] = DEFAULT_QUICK_CHECKLISTS;

function emitStoreChange() {
  listeners.forEach((listener) => listener());
}

export function subscribeQuickToolsStore(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === QUICK_TOOLS_CONFIG_STORAGE_KEY ||
      event.key === QUICK_CHECKLISTS_STORAGE_KEY ||
      event.key === null
    ) {
      cachedConfigRaw = undefined;
      cachedChecklistsRaw = undefined;
      listener();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function getServerQuickToolsConfigSnapshot(): QuickToolsConfig {
  return DEFAULT_QUICK_TOOLS_CONFIG;
}

export function getQuickToolsConfigSnapshot(): QuickToolsConfig {
  if (typeof window === "undefined") {
    return DEFAULT_QUICK_TOOLS_CONFIG;
  }

  try {
    const raw = window.localStorage.getItem(QUICK_TOOLS_CONFIG_STORAGE_KEY);
    if (raw === cachedConfigRaw) {
      return cachedConfigValue;
    }
    cachedConfigRaw = raw;
    cachedConfigValue = loadQuickToolsConfig();
    return cachedConfigValue;
  } catch {
    return DEFAULT_QUICK_TOOLS_CONFIG;
  }
}

export function getServerQuickChecklistsSnapshot(): QuickChecklist[] {
  return DEFAULT_QUICK_CHECKLISTS;
}

export function getQuickChecklistsSnapshot(): QuickChecklist[] {
  if (typeof window === "undefined") {
    return DEFAULT_QUICK_CHECKLISTS;
  }

  try {
    const raw = window.localStorage.getItem(QUICK_CHECKLISTS_STORAGE_KEY);
    if (raw === cachedChecklistsRaw) {
      return cachedChecklistsValue;
    }
    cachedChecklistsRaw = raw;
    cachedChecklistsValue = loadQuickChecklists();
    return cachedChecklistsValue;
  } catch {
    return DEFAULT_QUICK_CHECKLISTS;
  }
}

export function saveQuickToolsConfig(
  next: Partial<QuickToolsConfig>
): QuickToolsConfig {
  const normalized = normalizeQuickToolsConfig(next);
  if (typeof window === "undefined") {
    return normalized;
  }

  try {
    const serialized = JSON.stringify(normalized);
    window.localStorage.setItem(QUICK_TOOLS_CONFIG_STORAGE_KEY, serialized);
    cachedConfigRaw = serialized;
    cachedConfigValue = normalized;
    emitStoreChange();
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  return normalized;
}

export function resetQuickToolsConfig(): QuickToolsConfig {
  return saveQuickToolsConfig(DEFAULT_QUICK_TOOLS_CONFIG);
}

export function saveQuickChecklists(
  checklists: QuickChecklist[]
): QuickChecklist[] {
  const safeLists = checklists.length > 0 ? checklists : cloneDefaultChecklists();
  if (typeof window === "undefined") {
    return safeLists;
  }

  try {
    const serialized = JSON.stringify(safeLists);
    window.localStorage.setItem(QUICK_CHECKLISTS_STORAGE_KEY, serialized);
    cachedChecklistsRaw = serialized;
    cachedChecklistsValue = safeLists;
    emitStoreChange();
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  return safeLists;
}

export function toggleChecklistItem(
  checklists: QuickChecklist[],
  checklistId: string,
  itemId: string
): QuickChecklist[] {
  return checklists.map((list) =>
    list.id !== checklistId
      ? list
      : {
          ...list,
          items: list.items.map((item) =>
            item.id === itemId ? { ...item, done: !item.done } : item
          ),
        }
  );
}

export function addChecklistItem(
  checklists: QuickChecklist[],
  checklistId: string,
  text: string
): QuickChecklist[] {
  const trimmed = text.trim();
  if (!trimmed) return checklists;

  const newItem: QuickChecklistItem = {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: trimmed,
    done: false,
  };

  return checklists.map((list) =>
    list.id !== checklistId
      ? list
      : {
          ...list,
          items: [...list.items, newItem],
        }
  );
}

export function removeChecklistItem(
  checklists: QuickChecklist[],
  checklistId: string,
  itemId: string
): QuickChecklist[] {
  return checklists.map((list) =>
    list.id !== checklistId
      ? list
      : {
          ...list,
          items: list.items.filter((item) => item.id !== itemId),
        }
  );
}

export function resetChecklistItems(
  checklists: QuickChecklist[],
  checklistId: string
): QuickChecklist[] {
  return checklists.map((list) =>
    list.id !== checklistId
      ? list
      : {
          ...list,
          items: list.items.map((item) => ({ ...item, done: false })),
        }
  );
}
