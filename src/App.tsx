import { Link, Route, Routes } from "react-router-dom";
import { IconSearch } from "./components/Icons";
import Layout from "./components/Layout";
import { useI18n } from "./lib/i18n";
import Account from "./pages/Account";
import Admin from "./pages/Admin";
import Checkout from "./pages/Checkout";
import Contact from "./pages/Contact";
import Favorites from "./pages/Favorites";
import Home from "./pages/Home";
import InfoPage from "./pages/InfoPage";
import PaymentCallback from "./pages/PaymentCallback";
import ProductPage from "./pages/ProductPage";
import Products from "./pages/Products";
import TrackOrder from "./pages/TrackOrder";
import Invoice from "./pages/Invoice";

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="wrap" style={{ paddingBlock: "72px 96px" }}>
      <div className="panel empty-showcase" style={{ maxWidth: 560, margin: "0 auto" }}>
        <div className="empty-showcase-icon">
          <IconSearch size={30} />
        </div>
        <h1 style={{ fontSize: "clamp(2.5rem, 6vw, 3.6rem)", color: "var(--accent)", lineHeight: 1 }}>404</h1>
        <p style={{ color: "var(--muted)", margin: "6px 0 12px" }}>{t("not_found_desc")}</p>
        <div className="row">
          <Link className="btn" to="/">{t("back_to_home")}</Link>
          <Link className="btn ghost" to="/products">{t("all_products")}</Link>
          <Link className="btn ghost" to="/track">{t("nav_track")}</Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Admin />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:id" element={<ProductPage />} />
        <Route path="favorites" element={<Favorites />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="payment/callback" element={<PaymentCallback />} />
        <Route path="invoice/:id" element={<Invoice />} />
        <Route path="track" element={<TrackOrder />} />
        <Route path="info/:slug" element={<InfoPage />} />
        <Route path="contact" element={<Contact />} />
        <Route path="account" element={<Account />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
