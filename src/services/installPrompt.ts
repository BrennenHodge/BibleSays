import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Web-only "install the app" support for the PWA build (see scripts/pwa.mjs).
 *
 * The browser fires `beforeinstallprompt` only when the site can be installed here and isn't installed
 * yet, sometimes before any screen with an install button has mounted. So this module listens from the
 * moment it is first imported (the root layout imports it) and keeps the event until a button uses it.
 *
 * That event is the only signal for showing the button. Chromium 158+ also exposes `navigator.install()`
 * (Web Install API) everywhere, including Incognito and for already-installed sites, so its presence says
 * nothing about installability; it is only used to open the dialog once the event has said yes.
 *
 * `useCanInstall()` is therefore false on iOS Safari, inside the installed app, where installing isn't
 * possible, and on native.
 */

type InstallOutcome = 'accepted' | 'dismissed';
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: InstallOutcome }>;
};
type WebInstallNavigator = Navigator & { install?: () => Promise<unknown>; standalone?: boolean };

const isBrowser = Platform.OS === 'web' && typeof window !== 'undefined';

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const nav = () => navigator as WebInstallNavigator;
const hasWebInstall = () => isBrowser && typeof nav().install === 'function';
const standaloneQuery = isBrowser && window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
const runningInstalled = () => !!standaloneQuery?.matches || (isBrowser && nav().standalone === true);

if (isBrowser) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep the browser's own mini-infobar from showing; our button offers it instead
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    emit();
  });
  standaloneQuery?.addEventListener?.('change', emit);
}

function canInstall(): boolean {
  return isBrowser && !installed && !runningInstalled() && deferred !== null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True while the browser can install the web app (never on native, iOS Safari, or inside the installed app). */
export function useCanInstall(): boolean {
  return useSyncExternalStore(subscribe, canInstall, () => false);
}

/** Opens the browser's install dialog. Resolves with what the reader chose, or 'unavailable'. */
export async function promptInstall(): Promise<InstallOutcome | 'unavailable'> {
  if (!canInstall()) return 'unavailable';
  if (hasWebInstall()) {
    try {
      await nav().install!();
      deferred = null;
      installed = true;
      emit();
      return 'accepted';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'dismissed'; // closed the dialog; the button stays
      // Any other failure: fall back to the saved beforeinstallprompt event below.
    }
  }
  const event = deferred;
  if (!event) return 'unavailable';
  deferred = null; // a saved event can only be prompted once
  emit();
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === 'accepted') installed = true;
  emit();
  return outcome;
}
