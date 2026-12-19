import React, { useState } from 'react';
import PublicShell from "../components/layout/PublicShell";
import { btn, eyebrow, type } from "../components/ui/tokens";
import { FromTheData } from "../components/ui/LandingDetail";

const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL || '';

function Newsletter() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [message, setMessage] = useState('');

  const isValidEmail = (value) => {
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 254 || /[\r\n]/.test(trimmed)) return false;
    return /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(trimmed);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }
    setStatus('loading');
    setMessage('');

    try {
      const res = await fetch(`${API_URL}/web/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to subscribe right now.');
      }

      setStatus('success');
      setMessage(data.message || "You're subscribed! Check your inbox for a confirmation.");
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMessage(err.message || 'Something went wrong. Please try again.');
    }
  };

  // NotiFlow Weekly (marketing.md item 8), cut to MINIMAL.md: one message, one form, one promise we can keep.
  return (
    <PublicShell
      title="NotiFlow Weekly: one push chart a week"
      description="One chart a week from NotiFlow data, and one push worth a look. Free."
      path="/newsletter"
      width="max-w-2xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-6"
    >
      <p className={eyebrow}>NotiFlow Weekly</p>
      <h1 className={type.pageH1}>One push chart a week. Free.</h1>
      <p className={type.lead}>
        One chart from NotiFlow data (a share, an index or a multiple), and one push worth a look.
        Three minutes to read.
      </p>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <label htmlFor="newsletter-email" className="block text-sm font-semibold text-slate-700">
          Work email
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="newsletter-email"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-pink-700 focus:outline-none focus:ring-2 focus:ring-pink-700"
            required
          />
          <button type="submit" disabled={status === 'loading'} className={`${btn.primary} shrink-0`}>
            {status === 'loading' ? 'Signing up…' : 'Get NotiFlow Weekly'}
          </button>
        </div>
        <p role="status" aria-live="polite" className={`text-sm ${status === 'error' ? 'text-red-800' : 'text-slate-700'}`}>
          {message}
        </p>
        <p className={type.fine}>
          First issue in January 2027. One email a week, unsubscribe any time. We never share your address.
        </p>
      </form>
      {/* UX round 2 (2026-12-19): "From the data" moved here from the landing page (copy unchanged). */}
      <FromTheData className="border-t border-slate-200 pt-8" />
    </PublicShell>
  );
}

export default Newsletter;
