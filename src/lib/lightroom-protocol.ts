export type DevicePlatform = "desktop" | "android" | "ios";

export const LIGHTROOM_PROTOCOL_URI = "organizaary-lr://open";

export const LIGHTROOM_IOS_URI = "lightroom://";

export const LIGHTROOM_MOBILE_URI = LIGHTROOM_IOS_URI;

export const LIGHTROOM_ANDROID_INTENT_URI =
  "intent://#Intent;package=com.adobe.lrmobile;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;S.browser_fallback_url=https%3A%2F%2Flightroom.adobe.com%2F;end";

export const LIGHTROOM_WEB_URL = "https://lightroom.adobe.com/";

export const LIGHTROOM_INSTALLER_PATH = "/scripts/instalar-atalho-lightroom.bat";

export const LIGHTROOM_SETUP_STEPS: string[] = [
  "Baixe o arquivo instalador (.bat) clicando no botão abaixo.",
  "Execute o instalador no Windows (não exige privilégios de administrador) para registrar o Lightroom Classic.",
  "Pronto! Ao clicar em Lightroom PC no painel, permita que o navegador abra o atalho uma única vez.",
];

export function getDevicePlatform(): DevicePlatform {
  if (typeof navigator === "undefined") {
    return "desktop";
  }

  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) {
    return "android";
  }

  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && (navigator.maxTouchPoints ?? 0) > 1);

  if (isIos) {
    return "ios";
  }

  return "desktop";
}

export function isMobileDevice(): boolean {
  return getDevicePlatform() !== "desktop";
}
