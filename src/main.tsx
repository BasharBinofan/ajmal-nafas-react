import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { DataProvider } from "./lib/data";
import { I18nProvider } from "./lib/i18n";
import { StoreProvider } from "./lib/store";
import "./styles.css";

if (
  window.location.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(window.location.hostname)
) {
  window.location.replace(`https://${window.location.host}${window.location.pathname}${window.location.search}${window.location.hash}`);
}

try {
  if (!sessionStorage.getItem("an_visit_counted")) {
    const count = Number(localStorage.getItem("an_visit_count") || "0");
    localStorage.setItem("an_visit_count", String(count + 1));
    sessionStorage.setItem("an_visit_counted", "1");
  }
} catch {}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <DataProvider>
          <StoreProvider>
            <App />
          </StoreProvider>
        </DataProvider>
      </I18nProvider>
    </BrowserRouter>
  </React.StrictMode>
);
