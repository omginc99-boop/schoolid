'use client';

// Registers the service worker, which is what makes SchoolID installable.
// Mounted once in the root layout so the install option is offered from any
// page, not only the landing page.
import { useEffect } from 'react';

export default function ServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // Registration failing is not worth bothering anyone about: the app works
    // exactly the same, it just cannot be installed on this browser.
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  return null;
}
