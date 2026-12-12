import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";

export default function Contact() {
  const { settings, submitMessage } = useData();
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) return;
    setErr(null);
    setSending(true);
    try {
      await submitMessage({ name: name.trim(), phone: phone.trim(), message: message.trim() });
      setSent(true);
      setName("");
      setPhone("");
      setMessage("");
    } catch (e: any) {
      setErr(e?.message || "Error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="wrap" style={{ paddingBlock: "40px 72px" }}>
      <p className="crumb"><Link to="/">{t("home")}</Link> / {t("contact_us")}</p>
      <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", marginBottom: 24 }}>{t("contact_us")}</h1>

      <div className="two-col">
        <form className="panel form-stack" onSubmit={onSubmit}>
          <h2>{t("contact_send_title")}</h2>
          {sent && <p className="notice ok">{t("contact_sent_ok")}</p>}
          {err && <p className="notice err">{err}</p>}
          <label>
            <span>{t("your_name")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            <span>{t("phone_req").replace(" *", "")}</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05xxxxxxxx" />
          </label>
          <label>
            <span>{t("contact_message_req")}</span>
            <textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} required />
          </label>
          <button className="btn" type="submit" disabled={sending}>
            {sending ? t("submitting") : t("send_message")}
          </button>
        </form>

        <div className="panel form-stack">
          <h2>{t("contact_channels")}</h2>
          <p style={{ color: "var(--muted)" }}>{t("contact_channels_desc")}</p>
          <ul className="info-list">
            <li>
              <strong>{t("whatsapp")}:</strong>{" "}
              {settings.whatsapp ? (
                <a
                  href={`https://wa.me/${settings.whatsapp.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--accent)", textDecoration: "underline" }}
                >
                  {settings.whatsapp}
                </a>
              ) : (
                t("added_later")
              )}
            </li>
            <li>
              <strong>{t("instagram")}:</strong>{" "}
              {settings.instagram ? (
                <a
                  href={
                    settings.instagram.startsWith("http")
                      ? settings.instagram
                      : `https://instagram.com/${settings.instagram.replace(/^@/, "")}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--accent)", textDecoration: "underline" }}
                >
                  {settings.instagram}
                </a>
              ) : (
                t("added_later")
              )}
            </li>
            <li>
              <strong>{t("snapchat")}:</strong>{" "}
              {settings.snapchat ? (
                <a
                  href={
                    settings.snapchat.startsWith("http")
                      ? settings.snapchat
                      : `https://snapchat.com/add/${settings.snapchat.replace(/^@/, "")}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--accent)", textDecoration: "underline" }}
                >
                  {settings.snapchat}
                </a>
              ) : (
                t("added_later")
              )}
            </li>
            {settings.email && (
              <li>
                <strong>{t("email")}:</strong>{" "}
                <a href={`mailto:${settings.email}`} style={{ color: "var(--accent)", textDecoration: "underline" }}>
                  {settings.email}
                </a>
              </li>
            )}
            {settings.address && <li><strong>{t("address")}:</strong> {settings.address}</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
