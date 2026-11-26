import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Web only. Each deploy replaces the content-hashed JS chunks on the server, and the new service worker
 * takes over open pages as soon as it activates. A page still running the previous build would then ask
 * for chunks that no longer exist the first time it opens a screen it hasn't loaded yet. So once a newer
 * service worker takes control, the next screen change reloads the page into the new build.
 */
let updateReady = false;

if (Platform.OS === 'web' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  let controller = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first worker taking control (first visit) is the same build; only a replacement is an update.
    if (controller) updateReady = true;
    controller = navigator.serviceWorker.controller;
  });
}

export function useReloadOnUpdate() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (updateReady) window.location.reload();
  }, [pathname]);
}
