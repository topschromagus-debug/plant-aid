import { useState, useEffect, useRef } from 'react';
import { MdMarkEmailRead, MdError, MdClose } from 'react-icons/md';
import {
  sendVerificationCode,
  MAX_ATTEMPTS,
  RESEND_COOLDOWN_SECONDS,
} from '../../Service/EmailVerification';

// ─────────────────────────────────────────────────────────────
// Verify Email Modal — asks for the 6-digit code we emailed.
//
// Props:
//   email, name   – who the code was sent to
//   initial       – { code, expiresAt } from the first send
//   onVerified()  – called once the right code is entered
//   onCancel()    – user closed the modal
// ─────────────────────────────────────────────────────────────
export default function VerifyEmailModal({ email, name, initial, onVerified, onCancel }) {
  const [sent,      setSent]      = useState(initial);   // { code, expiresAt }
  const [input,     setInput]     = useState('');
  const [error,     setError]     = useState('');
  const [attempts,  setAttempts]  = useState(0);
  const [cooldown,  setCooldown]  = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  // Resend cooldown countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const locked = attempts >= MAX_ATTEMPTS;

  const handleVerify = (e) => {
    e.preventDefault();
    if (locked) return;

    if (Date.now() > sent.expiresAt) {
      setError('This code has expired. Please request a new one.');
      return;
    }
    if (input.trim() !== sent.code) {
      const next = attempts + 1;
      setAttempts(next);
      setInput('');
      setError(
        next >= MAX_ATTEMPTS
          ? 'Too many wrong tries. Please request a new code.'
          : `That code is not right. ${MAX_ATTEMPTS - next} tries left.`,
      );
      return;
    }
    onVerified();
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError('');
    try {
      const fresh = await sendVerificationCode(email, name);
      setSent(fresh);
      setAttempts(0);
      setInput('');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      console.error('Verification email error:', err);
      setError('Could not send a new code. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div
        className="relative w-full max-w-sm bg-white dark:bg-[#1a1a1a] rounded-3xl shadow-2xl p-8 flex flex-col items-center text-center"
        style={{ animation: 'fadeUp 0.3s ease-out' }}
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center transition-colors"
        >
          <MdClose className="text-zinc-600" />
        </button>

        <div className="w-16 h-16 rounded-full bg-[#e6f9f1] flex items-center justify-center mb-5">
          <MdMarkEmailRead className="text-[#1b6b51] text-4xl" />
        </div>

        <h2 className="text-2xl font-bold text-black dark:text-white tracking-tight mb-2">
          Check your email
        </h2>
        <p className="text-sm text-[#47464a] leading-relaxed mb-6">
          We sent a 6-digit code to<br />
          <span className="font-semibold text-black dark:text-white break-all">{email}</span>
        </p>

        {error && (
          <div className="w-full mb-4 p-3 bg-[#ffdad6]/40 border border-[#ba1a1a]/10 rounded-xl flex items-center gap-2 text-left">
            <MdError className="text-[#ba1a1a] w-5 h-5 flex-shrink-0" />
            <span className="text-xs text-[#93000a] font-medium">{error}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="w-full space-y-4">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            disabled={locked}
            className="w-full text-center text-2xl font-bold tracking-[0.5em] bg-[#f4f2fd] border border-[#c8c5ca] rounded-xl py-4 pl-[0.5em] focus:outline-none focus:border-[#1b6b51] focus:ring-4 focus:ring-[#1b6b51]/5 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={input.length !== 6 || locked}
            className="w-full bg-black text-white rounded-xl px-5 py-3.5 text-sm font-bold hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-40 disabled:pointer-events-none"
          >
            Verify &amp; Create Account
          </button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="mt-4 text-sm font-semibold text-[#1b6b51] hover:underline disabled:text-zinc-400 disabled:no-underline disabled:cursor-not-allowed"
        >
          {resending
            ? 'Sending…'
            : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : 'Resend code'}
        </button>
        <p className="mt-2 text-xs text-[#47464a]/60">Can&apos;t find it? Check your spam folder.</p>
      </div>

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
