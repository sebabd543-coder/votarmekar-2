import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  Database,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Search,
  ShieldCheck,
  Vote,
} from 'lucide-react';
import {
  auth,
  CHIEF_ADMIN_EMAIL,
  formatFirebaseAuthErrorBn,
  googleProvider,
} from '../lib/firebase';

interface AuthGateViewProps {
  user: User | null;
  authError?: string;
  isPublicSearchEnabled: boolean;
  publicSearchTitle: string;
  onOpenPublicSearch: () => void;
  onEnterLocalMode: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  user,
  isPublicSearchEnabled,
  publicSearchTitle,
  onOpenPublicSearch,
  onEnterLocalMode,
  onNotify,
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthErrorBn(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        onNotify('পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।', 'success');
        setMode('login');
      } else if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user);
        onNotify('অ্যাকাউন্ট তৈরি হয়েছে। অনুগ্রহ করে আপনার ইমেইল ইনবক্স থেকে ভেরিফাই করুন।', 'info');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthErrorBn(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerify = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await sendEmailVerification(user);
      onNotify('ভেরিফিকেশন ইমেইল পাঠানো হয়েছে। ইনবক্স/স্প্যাম ফোল্ডার চেক করুন।', 'success');
    } catch (err) {
      setErrorMsg(formatFirebaseAuthErrorBn(err));
    } finally {
      setBusy(false);
    }
  };

  // Signed in, but either email not verified OR not authorized on allowlist
  if (user) {
    const needsVerify = !user.emailVerified;
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#06241c] via-[#0a362a] to-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {needsVerify ? 'ইমেইল ভেরিফিকেশন প্রয়োজন' : 'অ্যাক্সেস অনুমোদিত নয়'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {needsVerify
                ? `আপনার অ্যাকাউন্ট (${user.email}) এখনো ভেরিফাই হয়নি। নিরাপত্তার জন্য ইমেইল ভেরিফাই করে পুনরায় লগইন করুন।`
                : `এই সাইটটি বর্তমানে প্রাইভেট (পাবলিক বন্ধ)। "${user.email}" জিমেইলটি এডমিন তালিকায় যুক্ত নেই। প্রধান এডমিন (${CHIEF_ADMIN_EMAIL}) এর সাথে যোগাযোগ করুন।`}
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs p-2.5">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            {needsVerify && (
              <button
                type="button"
                disabled={busy}
                onClick={handleResendVerify}
                className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                ভেরিফিকেশন লিংক পুনরায় পাঠান
              </button>
            )}
            {isPublicSearchEnabled && (
              <button
                type="button"
                onClick={onOpenPublicSearch}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 text-sm font-bold cursor-pointer"
              >
                <Search className="w-4 h-4" /> পাবলিক ভোটার সার্চ খুলুন
              </button>
            )}
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> লগআউট / অন্য অ্যাকাউন্ট
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#06241c] via-[#0a362a] to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-[#06241c] text-white px-6 py-6 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center mb-3">
            <Vote className="w-6 h-6" strokeWidth={2.3} />
          </div>
          <h1 className="text-xl font-extrabold">ভোটার ই-স্লিপ ও OCR প্রো</h1>
          <p className="text-xs text-emerald-200 mt-1 flex items-center justify-center gap-1">
            <Lock className="w-3.5 h-3.5" /> প্রাইভেট এডমিন প্যানেল (পাবলিক অ্যাক্সেস বন্ধ)
          </p>
        </div>

        <div className="p-6 space-y-4">
          {/* Google Sign-In button */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 py-2.5 px-4 text-sm font-bold cursor-pointer transition disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84Z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z" />
            </svg>
            Google (Gmail) দিয়ে লগইন করুন
          </button>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <div className="flex-1 h-px bg-slate-200" />
            <span>অথবা ইমেইল ও পাসওয়ার্ড</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">জিমেইল / ইমেইল</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পাসওয়ার্ড</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs p-2.5 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 text-sm font-bold cursor-pointer transition disabled:opacity-60"
            >
              {busy
                ? 'অপেক্ষা করুন...'
                : mode === 'login'
                  ? 'লগইন করুন'
                  : mode === 'signup'
                    ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                    : 'পাসওয়ার্ড রিসেট লিংক পাঠান'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode('reset');
                  }}
                  className="text-emerald-700 hover:underline font-medium cursor-pointer"
                >
                  পাসওয়ার্ড ভুলে গেছেন?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode('signup');
                  }}
                  className="text-slate-700 hover:underline font-medium cursor-pointer"
                >
                  নতুন নিবন্ধন
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setMode('login');
                }}
                className="text-emerald-700 hover:underline font-medium cursor-pointer mx-auto"
              >
                লগইন স্ক্রিনে ফিরে যান
              </button>
            )}
          </div>

          {isPublicSearchEnabled && (
            <div className="pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onOpenPublicSearch}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 py-2.5 text-xs font-bold cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {publicSearchTitle || 'পাবলিক ভোটার সার্চ খুলুন'}
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <button
              type="button"
              onClick={onEnterLocalMode}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 py-2.5 text-xs font-bold cursor-pointer transition"
            >
              <Database className="w-4 h-4 text-emerald-700" />
              ফায়ারবেস ছাড়া অফলাইন / লোকাল মোডে চালান
            </button>
            <p className="text-[10.5px] text-center text-slate-500">
              লোকাল মোডে সব ভোটার তথ্য শুধু আপনার ডিভাইসের ব্রাউজারে (IndexedDB) সেভ থাকে।
            </p>
          </div>

          <div className="text-[11px] text-center text-slate-400 flex items-center justify-center gap-1 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            ক্লাউড ডেটা শুধুমাত্র অনুমোদিত এডমিন জিমেইল দ্বারা সুরক্ষিত
          </div>
        </div>
      </div>
    </div>
  );
};
