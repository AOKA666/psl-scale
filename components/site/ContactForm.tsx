"use client";

import { useState } from "react";

// The contact form every visitor reaches the owner through: posts to the
// site's own Worker, which stores the message in D1 and reports back here.
export default function ContactForm() {
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true);
    setStatus("Sending…");
    try {
      const data = new FormData(form);
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (response.ok && body?.ok) {
        setStatus("Message received. Thank you — it will be read.");
        form.reset();
      } else if (response.status === 429) {
        setStatus("Too many messages from here just now. Please wait a little and try again.");
      } else {
        setStatus(body?.error ? `Could not send: ${body.error}` : "Could not send. Please try again in a moment.");
      }
    } catch {
      setStatus("Could not send — check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <label htmlFor="contact-email">Your email (for the reply)</label>
      <input id="contact-email" name="email" type="email" required placeholder="you@example.com" autoComplete="email" />
      <label htmlFor="contact-message">Your message</label>
      <textarea id="contact-message" name="message" required rows={7} placeholder="What you got, what you expected, and what you were using." />
      <button type="submit" className="btn btn-primary" disabled={sending} aria-busy={sending}>
        {sending ? "Sending…" : "Send message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite" className="contact-status">
        {status}
      </p>
    </form>
  );
}
