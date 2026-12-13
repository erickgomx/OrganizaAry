"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import {
  Sparkles,
  HardDrive,
  Aperture,
  Settings,
  ListChecks,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Circle,
  Plus,
  X,
  RotateCcw,
  Download,
  ExternalLink,
  Check,
} from "lucide-react";
import {
  LIGHTROOM_MOBILE_URI,
  LIGHTROOM_WEB_URL,
  isMobileDevice,
} from "@/lib/lightroom-protocol";
import {
  DEFAULT_DRIVE_URL,
  DEFAULT_GEMINI_URL,
  LIGHTROOM_INSTALLER_PATH,
  LIGHTROOM_SETUP_STEPS,
  addChecklistItem,
  getQuickChecklistsSnapshot,
  getQuickToolsConfigSnapshot,
  getServerQuickChecklistsSnapshot,
  getServerQuickToolsConfigSnapshot,
  removeChecklistItem,
  resetChecklistItems,
  resetQuickToolsConfig,
  saveQuickChecklists,
  saveQuickToolsConfig,
  subscribeQuickToolsStore,
  toggleChecklistItem,
} from "@/lib/quick-tools";

const subscribeNoop = () => () => {};
const getServerIsMobile = () => false;

export function QuickToolsBar() {
  const isMobile = useSyncExternalStore(
    subscribeNoop,
    isMobileDevice,
    getServerIsMobile
  );

  const config = useSyncExternalStore(
    subscribeQuickToolsStore,
    getQuickToolsConfigSnapshot,
    getServerQuickToolsConfigSnapshot
  );

  const checklists = useSyncExternalStore(
    subscribeQuickToolsStore,
    getQuickChecklistsSnapshot,
    getServerQuickChecklistsSnapshot
  );

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>(
    checklists[0]?.id ?? ""
  );
  const [newItemText, setNewItemText] = useState("");

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [geminiDraft, setGeminiDraft] = useState(config.geminiUrl);
  const [driveDraft, setDriveDraft] = useState(config.driveUrl);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const activeChecklist =
    checklists.find((list) => list.id === selectedChecklistId) ?? checklists[0];

  const totalItems = activeChecklist?.items.length ?? 0;
  const doneItems =
    activeChecklist?.items.filter((item) => item.done).length ?? 0;
  const progressPct =
    totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

  useEffect(() => {
    if (!isSettingsOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSettingsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSettingsOpen]);

  function handleOpenSettings() {
    setGeminiDraft(config.geminiUrl);
    setDriveDraft(config.driveUrl);
    setSavedFeedback(false);
    setIsSettingsOpen(true);
  }

  function handleSaveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = saveQuickToolsConfig({
      geminiUrl: geminiDraft,
      driveUrl: driveDraft,
      lightroomUri: config.lightroomUri,
    });
    setGeminiDraft(saved.geminiUrl);
    setDriveDraft(saved.driveUrl);
    setSavedFeedback(true);
    window.setTimeout(() => {
      setIsSettingsOpen(false);
      setSavedFeedback(false);
    }, 350);
  }

  function handleResetSettings() {
    const defaults = resetQuickToolsConfig();
    setGeminiDraft(defaults.geminiUrl);
    setDriveDraft(defaults.driveUrl);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1200);
  }

  function handleToggleItem(itemId: string) {
    if (!activeChecklist) return;
    const updated = toggleChecklistItem(checklists, activeChecklist.id, itemId);
    saveQuickChecklists(updated);
  }

  function handleAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeChecklist || !newItemText.trim()) return;
    const updated = addChecklistItem(
      checklists,
      activeChecklist.id,
      newItemText
    );
    saveQuickChecklists(updated);
    setNewItemText("");
  }

  function handleRemoveItem(itemId: string) {
    if (!activeChecklist) return;
    const updated = removeChecklistItem(checklists, activeChecklist.id, itemId);
    saveQuickChecklists(updated);
  }

  function handleResetChecklist() {
    if (!activeChecklist) return;
    const updated = resetChecklistItems(checklists, activeChecklist.id);
    saveQuickChecklists(updated);
  }

  function handleLightroomClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!isMobile) return;

    event.preventDefault();
    window.location.href = LIGHTROOM_MOBILE_URI;

    window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        window.open(LIGHTROOM_WEB_URL, "_blank", "noopener,noreferrer");
      }
    }, 1500);
  }

  return (
    <>
      <section
        aria-label="Atalhos rápidos e checklists"
        className="rounded-2xl border border-[#33293c] bg-[#16121b] px-4 py-3 shadow-sm"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          {/* Lado esquerdo: Atalhos rápidos */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#968a9c] mr-1">
              Atalhos
            </span>

            <a
              href={config.geminiUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir Gemini em nova aba"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] hover:border-[#9873a1]/60 text-xs font-medium text-[#f4eff5] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#bba0c1] shrink-0" />
              <span>Gemini</span>
              <ExternalLink className="w-3 h-3 text-[#968a9c]" />
            </a>

            <a
              href={config.driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir Google Drive em nova aba"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] hover:border-[#9fc193]/50 text-xs font-medium text-[#f4eff5] transition-colors"
            >
              <HardDrive className="w-3.5 h-3.5 text-[#9fc193] shrink-0" />
              <span>Drive</span>
              <ExternalLink className="w-3 h-3 text-[#968a9c]" />
            </a>

            <a
              href={isMobile ? LIGHTROOM_MOBILE_URI : config.lightroomUri}
              onClick={handleLightroomClick}
              title={
                isMobile
                  ? "Abrir Adobe Lightroom no celular"
                  : "Abrir Adobe Lightroom Classic no PC (ative uma única vez na engrenagem ao lado)"
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] hover:border-[#9873a1]/60 text-xs font-medium text-[#f4eff5] transition-colors"
            >
              <Aperture className="w-3.5 h-3.5 text-[#9873a1] shrink-0" />
              <span>{isMobile ? "Lightroom" : "Lightroom PC"}</span>
            </a>

            <button
              type="button"
              onClick={handleOpenSettings}
              title="Configurar atalhos / Ativar Lightroom no PC"
              aria-label="Configurar atalhos e ativar Lightroom no PC"
              className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] text-[#968a9c] hover:text-[#f4eff5] transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Lado direito: Resumo compacto de Checklists */}
          {activeChecklist && (
            <button
              type="button"
              onClick={() => setIsDrawerOpen((prev) => !prev)}
              aria-expanded={isDrawerOpen}
              className="inline-flex items-center justify-between md:justify-end gap-2.5 px-3 py-1.5 rounded-xl border border-[#33293c] bg-[#18131d] hover:bg-[#231c29] text-xs transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <ListChecks className="w-3.5 h-3.5 text-[#bba0c1] shrink-0" />
                <span className="font-medium text-[#f4eff5] truncate max-w-[170px] sm:max-w-[210px]">
                  {activeChecklist.title}
                </span>
              </span>

              <span className="inline-flex items-center gap-2 shrink-0">
                <span
                  className={`text-[11px] font-semibold tabular-nums ${
                    doneItems === totalItems && totalItems > 0
                      ? "text-[#9fc193]"
                      : "text-[#bba0c1]"
                  }`}
                >
                  {doneItems}/{totalItems}
                </span>

                <span className="w-14 h-1.5 rounded-full bg-[#231c29] overflow-hidden block">
                  <span
                    className={`block h-full rounded-full transition-all duration-300 ${
                      progressPct === 100 ? "bg-[#9fc193]" : "bg-[#9873a1]"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </span>

                {isDrawerOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#968a9c]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#968a9c]" />
                )}
              </span>
            </button>
          )}
        </div>

        {/* Gaveta expansível de Checklists dentro do mesmo card */}
        {isDrawerOpen && activeChecklist && (
          <div className="mt-3 pt-3 border-t border-[#33293c]/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Selecionar checklist rápido"
                className="flex flex-wrap items-center gap-1.5"
              >
                {checklists.map((list) => {
                  const isActive = list.id === activeChecklist.id;
                  const listDone = list.items.filter((i) => i.done).length;

                  return (
                    <button
                      key={list.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedChecklistId(list.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer border ${
                        isActive
                          ? "bg-[#231c29] border-[#9873a1]/70 text-[#f4eff5]"
                          : "bg-[#120e15] border-[#33293c]/80 text-[#968a9c] hover:text-[#f4eff5] hover:bg-[#18131d]"
                      }`}
                    >
                      <span>{list.title}</span>
                      <span className="text-[10px] tabular-nums text-[#bba0c1]">
                        {listDone}/{list.items.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleResetChecklist}
                disabled={doneItems === 0}
                title="Desmarcar todos os itens deste checklist"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] text-[11px] text-[#968a9c] hover:text-[#f4eff5] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Resetar</span>
              </button>
            </div>

            {activeChecklist.items.length === 0 ? (
              <p className="text-xs text-[#968a9c] py-2">
                Nenhum item neste checklist. Adicione o primeiro abaixo.
              </p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {activeChecklist.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#33293c]/60 bg-[#120e15]/80 hover:bg-[#18131d] px-2.5 py-1.5 transition-colors group"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleItem(item.id)}
                      className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#9fc193] shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[#968a9c] shrink-0" />
                      )}
                      <span
                        className={`text-xs leading-snug break-words ${
                          item.done
                            ? "line-through text-[#968a9c]"
                            : "text-[#f4eff5]"
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      title="Remover item"
                      aria-label={`Remover item ${item.text}`}
                      className="p-1 rounded-md text-[#968a9c]/70 hover:text-[#e06b63] hover:bg-[#231c29] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={handleAddItem}
              className="flex items-center gap-2 pt-0.5"
            >
              <input
                type="text"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                placeholder="Adicionar item rápido e pressionar Enter..."
                className="flex-1 min-w-0 rounded-xl border border-[#33293c] bg-[#120e15] px-3 py-1.5 text-xs text-[#f4eff5] placeholder:text-[#968a9c]/70 focus:outline-none focus:border-[#9873a1]"
              />
              <button
                type="submit"
                disabled={!newItemText.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#231c29] hover:bg-[#33293c] border border-[#33293c] text-xs font-medium text-[#bba0c1] hover:text-[#f4eff5] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar</span>
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Modal compacto de configuração dos atalhos e ativador do Lightroom */}
      {isSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-tools-settings-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsSettingsOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#33293c] bg-[#18131d] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#33293c]/80">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#bba0c1]" />
                <h3
                  id="quick-tools-settings-title"
                  className="text-sm font-semibold text-[#f4eff5]"
                >
                  Configurar Atalhos Rápidos
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                aria-label="Fechar modal"
                className="p-1 rounded-lg text-[#968a9c] hover:text-[#f4eff5] hover:bg-[#231c29] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bloco de ativação única do Lightroom no Windows */}
            <div className="rounded-xl border border-[#33293c] bg-[#120e15] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Aperture className="w-4 h-4 text-[#9873a1]" />
                  <h4 className="text-xs font-semibold text-[#f4eff5]">
                    Ativar Lightroom Classic no PC (Windows)
                  </h4>
                </div>
              </div>

              <ol className="space-y-1.5 text-[11px] text-[#968a9c] list-decimal list-inside leading-relaxed">
                {LIGHTROOM_SETUP_STEPS.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>

              <a
                href={LIGHTROOM_INSTALLER_PATH}
                download="instalar-atalho-lightroom.bat"
                className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-xl bg-[#231c29] hover:bg-[#33293c] border border-[#9873a1]/50 text-xs font-semibold text-[#f4eff5] transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#9fc193]" />
                <span>Baixar ativador (.bat) para Windows</span>
              </a>

              <p className="text-[11px] text-[#968a9c]">
                No celular (Android/iOS), o atalho abre automaticamente o app Adobe Lightroom Mobile.
              </p>
            </div>

            {/* Formulário de URLs personalizáveis */}
            <form onSubmit={handleSaveSettings} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="quick-tools-gemini-url"
                  className="block text-xs font-medium text-[#f4eff5]"
                >
                  URL do Gemini
                </label>
                <input
                  id="quick-tools-gemini-url"
                  type="url"
                  value={geminiDraft}
                  onChange={(e) => setGeminiDraft(e.target.value)}
                  placeholder={DEFAULT_GEMINI_URL}
                  className="w-full rounded-xl border border-[#33293c] bg-[#120e15] px-3 py-2 text-xs text-[#f4eff5] placeholder:text-[#968a9c]/60 focus:outline-none focus:border-[#9873a1]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="quick-tools-drive-url"
                  className="block text-xs font-medium text-[#f4eff5]"
                >
                  URL do Google Drive
                </label>
                <input
                  id="quick-tools-drive-url"
                  type="url"
                  value={driveDraft}
                  onChange={(e) => setDriveDraft(e.target.value)}
                  placeholder={DEFAULT_DRIVE_URL}
                  className="w-full rounded-xl border border-[#33293c] bg-[#120e15] px-3 py-2 text-xs text-[#f4eff5] placeholder:text-[#968a9c]/60 focus:outline-none focus:border-[#9873a1]"
                />
                <p className="text-[11px] text-[#968a9c]">
                  Dica: cole o link direto da pasta raiz de entregas da produtora.
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#33293c]/80">
                <button
                  type="button"
                  onClick={handleResetSettings}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] text-xs text-[#968a9c] hover:text-[#f4eff5] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restaurar padrão</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(false)}
                    className="px-3 py-1.5 rounded-xl border border-[#33293c] bg-[#120e15] hover:bg-[#231c29] text-xs font-medium text-[#968a9c] hover:text-[#f4eff5] transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#9873a1] hover:bg-[#a984b2] text-[#120e15] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {savedFeedback && <Check className="w-3.5 h-3.5" />}
                    <span>{savedFeedback ? "Salvo" : "Salvar"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
