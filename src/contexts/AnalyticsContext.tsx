import React, { createContext, useCallback, useContext, useEffect, useMemo } from "react";

/**
 * Site analytics via Google Analytics 4.
 *
 * Set VITE_GA_MEASUREMENT_ID (one GA4 web stream per domain) at build time to turn it on.
 * Without it, every call here is a no-op. No names, emails or messages are ever sent.
 */

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

const MEASUREMENT_ID: string | undefined = import.meta.env.VITE_GA_MEASUREMENT_ID;

interface AnalyticsContextType {
  trackPageView: (page: string) => void;
  /** Records that a contact form was sent. `formId` is a fixed label, never user input. */
  trackFormSubmission: (formId: string) => void;
  trackUserAction: (action: string, page: string) => void;
}

const AnalyticsContext = createContext<AnalyticsContextType | undefined>(undefined);

const loadGtag = (id: string) => {
  if (window.gtag) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js expects the `arguments` object itself.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  // Page views are sent manually on route change (single-page app).
  window.gtag("config", id, { send_page_view: false });
};

const send = (...args: unknown[]) => {
  if (MEASUREMENT_ID && window.gtag) window.gtag(...args);
};

export const AnalyticsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    if (MEASUREMENT_ID) loadGtag(MEASUREMENT_ID);
  }, []);

  const trackPageView = useCallback((page: string) => {
    send("event", "page_view", {
      page_title: page,
      page_location: window.location.href,
      page_path: window.location.pathname,
    });
  }, []);

  const trackFormSubmission = useCallback((formId: string) => {
    send("event", "generate_lead", { form_id: formId });
  }, []);

  const trackUserAction = useCallback((action: string, page: string) => {
    send("event", action, { page });
  }, []);

  const value = useMemo(
    () => ({ trackPageView, trackFormSubmission, trackUserAction }),
    [trackPageView, trackFormSubmission, trackUserAction],
  );

  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAnalytics = () => {
  const context = useContext(AnalyticsContext);
  if (!context) {
    throw new Error("useAnalytics must be used within AnalyticsProvider");
  }
  return context;
};
