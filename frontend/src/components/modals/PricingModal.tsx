import React, { useState, useEffect, useRef } from 'react';
import { Rocket, Check, X, QrCode, Building2, Phone, Mail, Send, Loader2, CheckCircle, Clock, AlertCircle, Lock } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { AuthForm } from '../auth/AuthForm';
import { supabase } from '../../lib/supabase';
import { withAppClientKey } from '../../api/appHeaders';

// ─── VietQR payment modal ───────────────────────────────────────────────────
const BANK_CODE        = import.meta.env.VITE_BANK_CODE        || '';
const BANK_ACCOUNT     = import.meta.env.VITE_BANK_ACCOUNT_NUMBER || '';
const BANK_NAME        = import.meta.env.VITE_BANK_ACCOUNT_NAME   || '';

function buildVietQRUrl(amount: number, description: string) {
  const base = 'https://img.vietqr.io/image';
  const enc  = encodeURIComponent(description);
  return `${base}/${BANK_CODE}-${BANK_ACCOUNT}-compact2.png?amount=${amount}&addInfo=${enc}`;
}

// ─── PaymentQRModal ─────────────────────────────────────────────────────────
interface PaymentQRModalProps {
  plan: string;
  amount: number;
  userId: string;
  userEmail: string;
  onClose: () => void;
  onSuccess: () => void;
  lang: 'Vietnamese' | 'English';
}

const PaymentQRModal: React.FC<PaymentQRModalProps> = ({ plan, amount, userId, userEmail, onClose, onSuccess, lang }) => {
  const [paymentId, setPaymentId]   = useState<string | null>(null);
  const [status, setStatus]         = useState<'init' | 'waiting' | 'confirmed' | 'error'>('init');
  const [errorMsg, setErrorMsg]     = useState('');
  const pollingRef                  = useRef<ReturnType<typeof setInterval> | null>(null);
  const description = `Knowledge ${paymentId || 'pending'}`;
  const qrUrl = buildVietQRUrl(amount, description);

  // Create payment request on mount
  useEffect(() => {
    const initPayment = async () => {
      try {
        if (!BANK_CODE || !BANK_ACCOUNT || !BANK_NAME) throw new Error('Payments are not configured.');
        const headers: any = { 'Content-Type': 'application/json' };
        if (supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
          }
        }

        const res = await fetch('/api/payments/request', {
          method: 'POST',
          headers: withAppClientKey(headers),
          body: JSON.stringify({ amount })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lỗi tạo yêu cầu thanh toán');
        setPaymentId(data.paymentId);
        setStatus('waiting');
      } catch (err: any) {
        setStatus('error');
        setErrorMsg(err.message);
      }
    };
    initPayment();
  }, []);

  // Poll payment status every 5s
  useEffect(() => {
    if (!paymentId || status !== 'waiting') return;
    pollingRef.current = setInterval(async () => {
      try {
        const headers: any = {};
        if (supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
          }
        }

        const res  = await fetch(`/api/payments/${paymentId}/status`, { headers: withAppClientKey(headers) });
        const data = await res.json();
        if (data.status === 'confirmed') {
          setStatus('confirmed');
          clearInterval(pollingRef.current!);
          setTimeout(onSuccess, 2000);
        }
      } catch {}
    }, 5000);
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, [paymentId, status]);

  return (
    <div className="fixed inset-0 bg-black/70 z-[400] flex items-center justify-center p-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl w-full max-w-sm p-8 shadow-2xl animate-in zoom-in-95 duration-200 relative">
        <button onClick={onClose} className="absolute top-5 right-5 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors">
          <X className="w-5 h-5" />
        </button>

        {/* Init loading */}
        {status === 'init' && (
          <div className="flex flex-col items-center gap-4 py-8">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--accent)]" />
            <p className="text-[13px] text-[var(--text-dim)]">
              {lang === 'Vietnamese' ? 'Đang tạo mã QR…' : 'Generating QR code…'}
            </p>
          </div>
        )}

        {/* Waiting for payment */}
        {status === 'waiting' && (
          <>
            <div className="text-center mb-5">
              <div className="flex items-center justify-center gap-2 mb-1">
                <QrCode className="w-5 h-5 text-[var(--accent)]" />
                <h3 className="text-lg font-black uppercase tracking-tighter">
                  {lang === 'Vietnamese' ? 'Quét mã thanh toán' : 'Scan to Pay'}
                </h3>
              </div>
              <p className="text-[11px] text-[var(--text-dim)] uppercase tracking-widest font-bold">
                Gói {plan} · {amount.toLocaleString('vi-VN')}₫
              </p>
            </div>

            <div className="bg-white rounded-2xl p-3 mx-auto w-fit mb-4 shadow-lg">
              <img src={qrUrl} alt="VietQR" className="w-52 h-52 object-contain" />
            </div>

            <div className="bg-[var(--btn-active)] rounded-xl p-3 text-[12px] text-center mb-4 border border-[var(--border)]">
              <p className="text-[var(--text-dim)] mb-1 font-bold">
                {lang === 'Vietnamese' ? 'Chuyển khoản đến' : 'Transfer to'}
              </p>
              <p className="text-[var(--accent)] font-black text-[15px]">{BANK_ACCOUNT}</p>
              <p className="text-[var(--text-dim)] mt-1 italic text-[11px]">{description}</p>
            </div>

            <div className="flex items-center gap-2 justify-center text-[11px] text-[var(--text-dim)]">
              <Clock className="w-3.5 h-3.5 animate-pulse text-[var(--accent)]" />
              {lang === 'Vietnamese'
                ? 'Đang chờ admin xác nhận thanh toán…'
                : 'Waiting for admin to confirm payment…'}
            </div>
          </>
        )}

        {/* Confirmed */}
        {status === 'confirmed' && (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <CheckCircle className="w-14 h-14 text-[var(--accent)]" />
            <h3 className="text-xl font-black uppercase tracking-tighter">
              {lang === 'Vietnamese' ? 'Thanh toán thành công!' : 'Payment Confirmed!'}
            </h3>
            <p className="text-[13px] text-[var(--text-dim)]">
              {lang === 'Vietnamese' ? 'Gói của bạn đã được kích hoạt.' : 'Your plan is now active.'}
            </p>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <AlertCircle className="w-10 h-10 text-red-500" />
            <p className="text-[13px] text-[var(--text-dim)]">{errorMsg}</p>
            <button onClick={onClose} className="text-[var(--accent)] text-[12px] font-bold hover:underline">
              {lang === 'Vietnamese' ? 'Đóng' : 'Close'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── ContactModal ────────────────────────────────────────────────────────────
interface ContactModalProps {
  onClose: () => void;
  lang: 'Vietnamese' | 'English';
}

const ContactModal: React.FC<ContactModalProps> = ({ onClose, lang }) => {
  const [form, setForm]     = useState({ companyName: '', phone: '', email: '' });
  const [loading, setLoading] = useState(false);
  const [sent, setSent]     = useState(false);
  const [error, setError]   = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
      }

      const res  = await fetch('/api/contact', {
        method: 'POST',
        headers: withAppClientKey(headers),
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi gửi thông tin');
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[400] flex items-center justify-center p-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl w-full max-w-sm p-8 shadow-2xl animate-in zoom-in-95 duration-200 relative">
        <button onClick={onClose} className="absolute top-5 right-5 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors">
          <X className="w-5 h-5" />
        </button>

        {sent ? (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <CheckCircle className="w-14 h-14 text-[var(--accent)]" />
            <h3 className="text-xl font-black uppercase tracking-tighter">
              {lang === 'Vietnamese' ? 'Gửi thành công!' : 'Sent!'}
            </h3>
            <p className="text-[13px] text-[var(--text-dim)]">
              {lang === 'Vietnamese'
                ? 'Chúng tôi sẽ liên hệ với bạn trong vòng 24 giờ.'
                : 'We will contact you within 24 hours.'}
            </p>
            <button onClick={onClose} className="mt-2 text-[var(--accent)] font-bold text-[12px] hover:underline">
              {lang === 'Vietnamese' ? 'Đóng' : 'Close'}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-6">
              <Building2 className="w-5 h-5 text-[var(--accent)]" />
              <h3 className="text-lg font-black uppercase tracking-tighter">
                {lang === 'Vietnamese' ? 'Liên hệ tư vấn' : 'Contact Us'}
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Company */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-1.5 block">
                  {lang === 'Vietnamese' ? 'Tên công ty' : 'Company Name'} *
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    id="contact-company"
                    required
                    value={form.companyName}
                    onChange={e => setForm(f => ({ ...f, companyName: e.target.value }))}
                    placeholder={lang === 'Vietnamese' ? 'Công ty ABC' : 'Acme Corp'}
                    className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-all"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-1.5 block">
                  {lang === 'Vietnamese' ? 'Số điện thoại' : 'Phone'} *
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    id="contact-phone"
                    required
                    type="tel"
                    value={form.phone}
                    onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                    placeholder="0901 234 567"
                    className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-all"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-1.5 block">
                  Email *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    id="contact-email"
                    required
                    type="email"
                    value={form.email}
                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="contact@company.com"
                    className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-all"
                  />
                </div>
              </div>

              {error && (
                <p className="text-red-500 text-[12px] font-bold">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[var(--accent)] text-[var(--bg)] py-3.5 rounded-xl font-black uppercase tracking-widest text-[12px] hover:opacity-90 transition-all flex items-center justify-center gap-2 mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {lang === 'Vietnamese' ? 'Gửi thông tin' : 'Send'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

// ─── CheckoutRegisterModal ────────────────────────────────────────────────────────
interface CheckoutRegisterModalProps {
  onClose: () => void;
  lang: 'Vietnamese' | 'English';
}

const CheckoutRegisterModal: React.FC<CheckoutRegisterModalProps> = ({ onClose, lang }) => {
  const {
    authMode,
    setAuthMode,
  } = useWorkspace();

  // Force register mode when opening
  useEffect(() => {
    setAuthMode('register');
  }, []);

  return (
    <div className="fixed inset-0 bg-black/70 z-[400] flex items-center justify-center p-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl w-full max-w-sm p-8 shadow-2xl animate-in zoom-in-95 duration-200 relative">
        <button onClick={onClose} className="absolute top-5 right-5 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-6">
          <Lock className="w-5 h-5 text-[var(--accent)]" />
          <h3 className="text-lg font-black uppercase tracking-tighter">
            {lang === 'Vietnamese' ? (authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản') : (authMode === 'login' ? 'Sign In' : 'Create Account')}
          </h3>
        </div>
        <p className="text-[12px] text-[var(--text-dim)] mb-6 -mt-3">
           {lang === 'Vietnamese' 
             ? (authMode === 'login' ? 'Vui lòng đăng nhập để tiếp tục.' : 'Vui lòng tạo tài khoản để nâng cấp gói Pro.') 
             : (authMode === 'login' ? 'Please sign in to continue.' : 'Please create an account to upgrade.')
           }
        </p>

        <AuthForm initialMode={authMode} />
      </div>
    </div>
  );
};

// ─── Main PricingModal ───────────────────────────────────────────────────────
export const PricingModal: React.FC = () => {
  const {
    lang,
    setShowPricingModal,
    setShowAuthModal,
    setAuthMode,
    billingCycle,
    setBillingCycle,
    user,
  } = useWorkspace();

  const [activeModal, setActiveModal] = useState<'none' | 'qr' | 'contact' | 'register_and_pay'>('none');
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const plan   = billingCycle === 'yearly' ? 'Pro Yearly' : 'Pro Monthly';
  const amount = billingCycle === 'yearly' ? 2_400_000 : 250_000; // VNĐ

  const onClose  = () => setShowPricingModal(false);
  const onSignUp = () => {
    setShowPricingModal(false);
    setAuthMode('register');
    setShowAuthModal(true);
  };

  const handleUpgradeClick = () => {
    if (!user) {
      setActiveModal('register_and_pay');
      return;
    }
    setActiveModal('qr');
  };

  // Transition from register to QR payment once user logs in
  useEffect(() => {
    if (user && activeModal === 'register_and_pay') {
      setActiveModal('qr');
    }
  }, [user, activeModal]);

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-[300] flex items-center justify-center p-4 text-[var(--text-main)] animate-in fade-in duration-300">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl w-full max-w-4xl p-6 shadow-2xl relative flex flex-col max-h-[95vh] animate-in zoom-in-95 duration-200">
          <button onClick={onClose} className="absolute top-5 right-5 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors z-50">
            <X className="w-5 h-5" />
          </button>

          <div className="text-center mb-6 shrink-0 mt-2">
            <h2 className="text-2xl font-black uppercase tracking-tighter mb-1 flex items-center justify-center gap-2">
              <Rocket className="w-6 h-6 text-[var(--accent)]" />
              {lang === 'Vietnamese' ? 'Gói Cước' : 'Pricing Plans'}
            </h2>
            <p className="text-[var(--text-dim)] text-[12px]">
              {lang === 'Vietnamese'
                ? 'Lựa chọn gói phù hợp để trải nghiệm sức mạnh AI.'
                : 'Choose the right plan to unlock your AI.'}
            </p>

            {/* Billing toggle */}
            <div className="flex items-center justify-center gap-4 mt-5">
              <span className={`text-[11px] font-bold uppercase tracking-widest ${billingCycle === 'monthly' ? 'text-[var(--text-main)]' : 'text-[var(--text-dim)]'}`}>
                {lang === 'Vietnamese' ? 'Tháng' : 'Monthly'}
              </span>
              <button
                onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
                className="w-10 h-5 bg-[var(--bg)] border border-[var(--border)] rounded-full relative p-0.5 transition-all"
              >
                <div className={`w-4 h-4 bg-[var(--accent)] rounded-full transition-all duration-300 ${billingCycle === 'yearly' ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold uppercase tracking-widest ${billingCycle === 'yearly' ? 'text-[var(--text-main)]' : 'text-[var(--text-dim)]'}`}>
                  {lang === 'Vietnamese' ? 'Năm' : 'Yearly'}
                </span>
                <span className="bg-[var(--accent)] text-[var(--bg)] text-[9px] px-2 py-0.5 rounded-sm font-black uppercase tracking-widest">
                  -20%
                </span>
              </div>
            </div>
          </div>

          {/* Payment success banner */}
          {paymentSuccess && (
            <div className="mb-4 bg-[var(--accent)]/10 border border-[var(--accent)]/30 rounded-xl p-3 flex items-center justify-center gap-2 shrink-0">
              <CheckCircle className="w-4 h-4 text-[var(--accent)]" />
              <p className="text-[11px] font-bold text-[var(--accent)]">
                {lang === 'Vietnamese' ? 'Kích hoạt thành công!' : 'Plan active!'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 pt-4 pb-2 px-2">
            {/* ── Hobby (Free) ── */}
            <div className="bg-[var(--bg)] border border-[var(--border)] rounded-xl p-5 flex flex-col hover:border-[var(--accent)]/30 transition-transform hover:-translate-y-1 duration-300">
              <div className="mb-4">
                <h3 className="text-lg font-black uppercase tracking-tighter mb-0.5">Hobby</h3>
                <p className="text-[10px] text-[var(--text-dim)] uppercase font-bold tracking-widest">
                  {lang === 'Vietnamese' ? 'Cá nhân' : 'Personal'}
                </p>
              </div>
              <div className="mb-6 flex items-baseline gap-1">
                <span className="text-2xl font-black">đ0</span>
                <span className="text-[var(--text-dim)] text-[11px] font-bold lowercase">
                  {lang === 'Vietnamese' ? '/tháng' : '/mo'}
                </span>
              </div>
              <ul className="space-y-3 mb-6 flex-1">
                {['Full platform access', 'Custom domain', 'Web editor', '14 days trial'].map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-main)]">
                     <Check className="w-3 h-3 text-[var(--accent)] shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => { onClose(); onSignUp(); }}
                className="w-full bg-[var(--btn-hover)] text-[var(--text-main)] py-2.5 rounded-lg font-black uppercase tracking-widest text-[10px] hover:bg-[var(--btn-active)] transition-all border border-[var(--border)]"
              >
                {lang === 'Vietnamese' ? 'Bắt đầu' : 'Start Free'}
              </button>
            </div>

            {/* ── Pro ── */}
            <div className="bg-[var(--bg)] border-2 border-[var(--accent)] rounded-xl p-5 flex flex-col relative shadow-xl shadow-[var(--accent)]/20 z-10 transition-transform hover:-translate-y-1 duration-300 md:scale-105">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[var(--accent)] text-[var(--bg)] px-3 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-md">
                {lang === 'Vietnamese' ? 'Khuyên dùng' : 'Popular'}
              </div>
              <div className="mb-4">
                <h3 className="text-lg font-black uppercase tracking-tighter mb-0.5">Pro</h3>
                <p className="text-[10px] text-[var(--text-dim)] uppercase font-bold tracking-widest">
                  {lang === 'Vietnamese' ? 'Startups' : 'Startups'}
                </p>
              </div>
              <div className="mb-6 flex flex-col">
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-black">
                    {billingCycle === 'yearly' ? '200K' : '250K'}
                  </span>
                  <span className="text-[var(--text-dim)] text-[11px] font-bold lowercase">
                    ₫{lang === 'Vietnamese' ? '/tháng' : '/mo'}
                  </span>
                </div>
                {billingCycle === 'yearly' && (
                  <p className="text-[9px] text-[var(--accent)] font-black uppercase mt-1">
                    {lang === 'Vietnamese' ? 'Billed 2.4M₫/yr' : 'Billed 2.4M₫/yr'}
                  </p>
                )}
              </div>
              <ul className="space-y-3 mb-6 flex-1">
                {['Invite team members', 'Assistant agent', 'Writing agent', 'Preview deployments'].map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-main)]">
                    <Check className="w-3 h-3 text-[var(--accent)] shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={handleUpgradeClick}
                className="w-full bg-[var(--accent)] text-[var(--bg)] py-2.5 rounded-lg font-black uppercase tracking-widest text-[10px] hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-[0_4px_15px_var(--accent-glow-strong)]"
              >
                <QrCode className="w-3 h-3" />
                {lang === 'Vietnamese' ? 'Nâng cấp' : 'Upgrade'}
              </button>
            </div>

            {/* ── Enterprise ── */}
            <div className="bg-[var(--bg)] border border-[var(--border)] rounded-xl p-5 flex flex-col hover:border-[var(--text-dim)] transition-transform hover:-translate-y-1 duration-300">
              <div className="mb-4">
                <h3 className="text-lg font-black uppercase tracking-tighter mb-0.5">Enterprise</h3>
                <p className="text-[10px] text-[var(--text-dim)] uppercase font-bold tracking-widest">
                  {lang === 'Vietnamese' ? 'Tổ chức' : 'Org'}
                </p>
              </div>
              <div className="mb-6 flex items-center h-[32px]">
                <span className="text-xl font-black uppercase tracking-tighter">
                  {lang === 'Vietnamese' ? 'Liên hệ' : 'Contact'}
                </span>
              </div>
              <ul className="space-y-3 mb-6 flex-1">
                {['Self updating', 'Analytics', 'Enterprise security', 'Migration & support'].map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-main)]">
                    <Check className="w-3 h-3 text-[var(--text-dim)] shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => setActiveModal('contact')}
                className="w-full bg-[var(--btn-hover)] text-[var(--text-main)] py-2.5 rounded-lg font-black uppercase tracking-widest text-[10px] hover:bg-[var(--btn-active)] transition-all border border-[var(--border)] flex items-center justify-center gap-2"
              >
                <Send className="w-3 h-3" />
                {lang === 'Vietnamese' ? 'Liên hệ' : 'Contact'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── QR Payment modal ── */}
      {activeModal === 'qr' && user && (
        <PaymentQRModal
          plan={plan}
          amount={amount}
          userId={user.id}
          userEmail={user.email ?? ''}
          lang={lang}
          onClose={() => setActiveModal('none')}
          onSuccess={() => {
            setActiveModal('none');
            setPaymentSuccess(true);
          }}
        />
      )}

      {/* ── Checkout Register modal ── */}
      {activeModal === 'register_and_pay' && !user && (
        <CheckoutRegisterModal
          lang={lang}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* ── Contact modal ── */}
      {activeModal === 'contact' && (
        <ContactModal
          lang={lang}
          onClose={() => setActiveModal('none')}
        />
      )}
    </>
  );
};
