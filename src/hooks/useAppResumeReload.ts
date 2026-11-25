"use client";

import { useEffect } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

// Si la app nativa (iOS/Android) estuvo en segundo plano mucho tiempo, iOS puede
// mantener el WKWebView "congelado" con el último estado renderizado (pantalla
// negra, fechas desactualizadas, datos viejos) en vez de matarlo y recargarlo.
// Forzamos un reload si vuelve a primer plano tras estar inactiva más de 15 min.
const UMBRAL_MS = 15 * 60 * 1000;

export function useAppResumeReload() {
    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return;

        let ultimaVezActiva = Date.now();
        const listenerPromise = App.addListener("appStateChange", ({ isActive }) => {
            if (isActive) {
                if (Date.now() - ultimaVezActiva > UMBRAL_MS) {
                    window.location.reload();
                }
            } else {
                ultimaVezActiva = Date.now();
            }
        });

        return () => { listenerPromise.then(l => l.remove()); };
    }, []);
}
