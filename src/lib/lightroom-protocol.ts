export const LIGHTROOM_PROTOCOL_URI = "organizaary-lr://open";

export const LIGHTROOM_MOBILE_URI = "lightroom://";

export const LIGHTROOM_WEB_URL = "https://lightroom.adobe.com/";

export const LIGHTROOM_INSTALLER_PATH = "/scripts/instalar-atalho-lightroom.bat";

export const LIGHTROOM_SETUP_STEPS: string[] = [
  "Baixe o arquivo instalador (.bat) clicando no botão abaixo.",
  "Execute o instalador no Windows (não exige privilégios de administrador) para registrar o Lightroom Classic.",
  "Pronto! Ao clicar em Lightroom PC no painel, permita que o navegador abra o atalho uma única vez.",
];

export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  const ua = navigator.userAgent || "";
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isIpadOs =
    navigator.platform === "MacIntel" && (navigator.maxTouchPoints ?? 0) > 1;

  return isMobileUa || isIpadOs;
}
