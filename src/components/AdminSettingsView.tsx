import React, { useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  Crown,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MailPlus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { auth, CHIEF_ADMIN_EMAIL, formatFirebaseAuthErrorBn } from '../lib/firebase';
import {
  addAllowedEmail,
  deleteAllowedEmail,
  deleteAllVoterListsCloud,
  fetchAllowedEmails,
  saveAppSettings,
  type AllowedEmailEntry,
  type AppSettingsData,
  type UserRole,
} from '../lib/cloudStore';
import { clearStore } from '../lib/db';
import { formatBnNumber } from '../lib/bengali';

interface AdminSettingsViewProps {
  user: User;
  role: UserRole;
  settings: AppSettingsData;
  voterCount: number;
  centerCount: number;
  onSettingsUpdated: (next: AppSettingsData) => void;
  onOpenPublicSearchPreview: () => void;
  onAllVotersDeleted: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  user,
  role,
  settings,
  voterCount,
  centerCount,
  onSettingsUpdated,
  onOpenPublicSearchPreview,
  onAllVotersDeleted,
  onNotify,
}) => {
  const isAdmin = role === 'chief-admin' || role === 'admin';
  const isChief = role === 'chief-admin';

  // Public access & search toggle state
  const [isPublicAccess, setIsPublicAccess] = useState(settings.isPublicAccessEnabled);
  const [isPublicSearch, setIsPublicSearch] = useState(settings.isPublicSearchEnabled);
  const [searchTitle, setSearchTitle] = useState(settings.publicSearchTitle);
  const [searchNote, setSearchNote] = useState(settings.publicSearchNote);
  const [savingSettings, setSavingSettings] = useState(false);

  // Gmail allowlist state
  const [emails, setEmails] = useState<AllowedEmailEntry[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'editor' | 'viewer'>('editor');
  const [newNote, setNewNote] = useState('');
  const [addingEmail, setAddingEmail] = useState(false);

  // Password change state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Delete all voter lists confirmation state
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [wipeInput, setWipeInput] = useState('');
  const [wiping, setWiping] = useState(false);
  const [wipeProgress, setWipeProgress] = useState(0);

  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  useEffect(() => {
    setIsPublicAccess(settings.isPublicAccessEnabled);
    setIsPublicSearch(settings.isPublicSearchEnabled);
    setSearchTitle(settings.publicSearchTitle);
    setSearchNote(settings.publicSearchNote);
  }, [settings]);

  const loadEmails = async () => {
    if (!isAdmin) return;
    setLoadingEmails(true);
    try {
      const list = await fetchAllowedEmails();
      setEmails(list);
    } catch {
      onNotify('অনুমোদিত জিমেইল তালিকা লোড করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setLoadingEmails(false);
    }
  };

  useEffect(() => {
    loadEmails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        isPublicAccessEnabled: isPublicAccess,
        isPublicSearchEnabled: isPublicSearch,
        publicSearchTitle: searchTitle.trim() || 'চূড়ান্ত ভোটার তালিকা — পাবলিক সার্চ',
        publicSearchNote: searchNote.trim(),
      };
      await saveAppSettings(payload, user.email || CHIEF_ADMIN_EMAIL);
      onSettingsUpdated({ ...payload, updatedBy: user.email || CHIEF_ADMIN_EMAIL });
      onNotify('পাবলিক অ্যাক্সেস ও সার্চ সেটিংস সংরক্ষিত হয়েছে!', 'success');
    } catch {
      onNotify('সেটিংস সংরক্ষণ করা যায়নি।', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    if (!clean.includes('@') || clean.length < 5) {
      onNotify('সঠিক জিমেইল / ইমেইল ঠিকানা দিন।', 'error');
      return;
    }
    setAddingEmail(true);
    try {
      await addAllowedEmail(clean, newRole, newNote.trim(), user.email || CHIEF_ADMIN_EMAIL);
      setNewEmail('');
      setNewNote('');
      await loadEmails();
      onNotify(`"${clean}" সফলভাবে যুক্ত করা হয়েছে।`, 'success');
    } catch {
      onNotify('জিমেইল যুক্ত করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setAddingEmail(false);
    }
  };

  const handleDeleteEmail = async (entry: AllowedEmailEntry) => {
    if (entry.email.toLowerCase() === CHIEF_ADMIN_EMAIL) return;
    try {
      await deleteAllowedEmail(entry.id);
      setEmails((prev) => prev.filter((x) => x.id !== entry.id));
      onNotify(`"${entry.email}" তালিকা থেকে সরানো হয়েছে।`, 'info');
    } catch {
      onNotify('জিমেইল সরাতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 6) {
      setPwMsg({ type: 'err', text: 'নতুন পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ type: 'err', text: 'নতুন পাসওয়ার্ড দুটি মিলছে না।' });
      return;
    }
    if (!user.email) return;

    setPwBusy(true);
    try {
      if (hasPasswordProvider && currentPw) {
        const cred = EmailAuthProvider.credential(user.email, currentPw);
        await reauthenticateWithCredential(user, cred);
      }
      await updatePassword(user, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setPwMsg({ type: 'ok', text: 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!' });
      onNotify('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!', 'success');
    } catch (err) {
      setPwMsg({ type: 'err', text: formatFirebaseAuthErrorBn(err) });
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!user.email) return;
    setPwBusy(true);
    setPwMsg(null);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setPwMsg({
        type: 'ok',
        text: `পাসওয়ার্ড রিসেট / সেট করার লিংক "${user.email}" ইমেইলে পাঠানো হয়েছে।`,
      });
    } catch (err) {
      setPwMsg({ type: 'err', text: formatFirebaseAuthErrorBn(err) });
    } finally {
      setPwBusy(false);
    }
  };

  const handleDeleteAllVoters = async () => {
    if (wipeInput.trim().toUpperCase() !== 'DELETE') return;
    setWiping(true);
    setWipeProgress(0);
    try {
      const deleted = await deleteAllVoterListsCloud((n) => setWipeProgress(n));
      await Promise.all([clearStore('voters'), clearStore('centers')]);
      onAllVotersDeleted();
      setShowWipeConfirm(false);
      setWipeInput('');
      onNotify(
        `সব ভোটার তালিকা ও ভোটকেন্দ্র সফলভাবে মুছে ফেলা হয়েছে (${formatBnNumber(deleted)}টি রেকর্ড)।`,
        'success'
      );
    } catch {
      onNotify('সব ভোটার তালিকা মুছতে সমস্যা হয়েছে।', 'error');
    } finally {
      setWiping(false);
    }
  };

  const roleLabel = (r: string) =>
    r === 'chief-admin'
      ? 'প্রধান এডমিন'
      : r === 'admin'
        ? 'এডমিন'
        : r === 'editor'
          ? 'অপারেটর'
          : 'দর্শক';

  return (
    <div className="space-y-5">
      {/* Identity card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            {isChief ? <Crown className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 truncate">
              {user.email}
            </h2>
            <p className="text-xs text-slate-600">
              পদবি: <strong className="text-emerald-800">{roleLabel(role)}</strong> • ফায়ারবেস ক্লাউড সংযুক্ত
            </p>
          </div>
        </div>
        {settings.isPublicSearchEnabled && (
          <button
            type="button"
            onClick={onOpenPublicSearchPreview}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" /> পাবলিক সার্চ ভিউ খুলুন
          </button>
        )}
      </div>

      {/* Public Access OFF + Public Search Option (Admin only) */}
      {isAdmin && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-bold text-slate-900">পাবলিক অ্যাক্সেস ও পাবলিক সার্চ সেটিংস</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-slate-600" /> সম্পূর্ণ অ্যাপ পাবলিক অ্যাক্সেস
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  বন্ধ রাখলে (সুপারিশকৃত) লগইন ছাড়া কেউ ড্যাশবোর্ড, OCR বা স্লিপ প্যানেল দেখতে পারবে না।
                </p>
              </div>
              <input
                type="checkbox"
                checked={isPublicAccess}
                onChange={(e) => setIsPublicAccess(e.target.checked)}
                className="w-5 h-5 mt-1 accent-emerald-700 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-indigo-600" /> পাবলিক ভোটার সার্চ অপশন
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  চালু রাখলে সাধারণ মানুষ লগইন ছাড়াই শুধু নিজের নাম, ক্রমিক ও ভোটকেন্দ্র সার্চ করতে পারবে (সমর্থক/ভোট স্ট্যাটাস লুকানো থাকবে)।
                </p>
              </div>
              <input
                type="checkbox"
                checked={isPublicSearch}
                onChange={(e) => setIsPublicSearch(e.target.checked)}
                className="w-5 h-5 mt-1 accent-indigo-600 shrink-0"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">পাবলিক সার্চ শিরোনাম</label>
              <input
                value={searchTitle}
                onChange={(e) => setSearchTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">পাবলিক সার্চ নির্দেশনা</label>
              <input
                value={searchNote}
                onChange={(e) => setSearchNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {savingSettings ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      )}

      {/* Add Gmail / Allowlist (Admin only) */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MailPlus className="w-5 h-5 text-emerald-700" />
            <div>
              <h3 className="text-base font-bold text-slate-900">জিমেইল ও এডমিন অ্যাক্সেস ব্যবস্থাপনা</h3>
              <p className="text-xs text-slate-500">
                প্রধান এডমিন ({CHIEF_ADMIN_EMAIL}) ছাড়া শুধুমাত্র নিচের তালিকায় যুক্ত জিমেইলগুলো লগইন করতে পারবে।
              </p>
            </div>
          </div>

          <form onSubmit={handleAddEmail} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="নতুন জিমেইল ঠিকানা (যেমন: user@gmail.com)"
              className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as 'admin' | 'editor' | 'viewer')}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
            >
              <option value="editor">অপারেটর (OCR + প্রিন্ট)</option>
              <option value="viewer">দর্শক (শুধু দেখবে)</option>
              {isChief && <option value="admin">এডমিন (পূর্ণ ক্ষমতা)</option>}
            </select>
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="নাম বা নোট (ঐচ্ছিক)"
              className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={addingEmail}
              className="sm:col-span-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-2 text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {addingEmail ? 'যুক্ত হচ্ছে...' : '+ যুক্ত করুন'}
            </button>
          </form>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 text-left font-semibold">জিমেইল</th>
                  <th className="py-2.5 px-3 text-left font-semibold">পদবি</th>
                  <th className="py-2.5 px-3 text-left font-semibold">নোট</th>
                  <th className="py-2.5 px-4 text-right font-semibold">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Locked Chief Admin row */}
                <tr className="bg-emerald-50/50">
                  <td className="py-2.5 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    {CHIEF_ADMIN_EMAIL}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-emerald-800">প্রধান এডমিন</td>
                  <td className="py-2.5 px-3 text-slate-600">স্থায়ী সুপার এডমিন</td>
                  <td className="py-2.5 px-4 text-right text-slate-400">সুরক্ষিত</td>
                </tr>

                {loadingEmails ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" /> লোড হচ্ছে...
                    </td>
                  </tr>
                ) : (
                  emails
                    .filter((e) => e.email.toLowerCase() !== CHIEF_ADMIN_EMAIL)
                    .map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{entry.email}</td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                            {roleLabel(entry.role)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{entry.note || '—'}</td>
                        <td className="py-2.5 px-4 text-right">
                          {(isChief || entry.role !== 'admin') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEmail(entry)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="সরান"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Password Change Section (Available to all logged-in users) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-emerald-700" />
          <div>
            <h3 className="text-base font-bold text-slate-900">পাসওয়ার্ড পরিবর্তন করুন</h3>
            <p className="text-xs text-slate-500">
              {hasPasswordProvider
                ? 'বর্তমান পাসওয়ার্ড যাচাই করে নতুন পাসওয়ার্ড সেট করুন অথবা ইমেইলে রিসেট লিংক পাঠান।'
                : 'আপনি Google দিয়ে লগইন করেছেন। নতুন পাসওয়ার্ড সেট করতে নিচের ফর্ম অথবা ইমেইল রিসেট লিংক ব্যবহার করুন।'}
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {hasPasswordProvider && (
            <input
              type="password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="বর্তমান পাসওয়ার্ড"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          )}
          <input
            type="password"
            required
            minLength={6}
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="নতুন পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            placeholder="নতুন পাসওয়ার্ড নিশ্চিত করুন"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="sm:col-span-3 flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={pwBusy}
              className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {pwBusy ? 'অপেক্ষা করুন...' : 'পাসওয়ার্ড পরিবর্তন করুন'}
            </button>
            <button
              type="button"
              disabled={pwBusy}
              onClick={handleSendResetLink}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              ইমেইলে রিসেট লিংক পাঠান
            </button>
          </div>
        </form>

        {pwMsg && (
          <div
            className={`rounded-lg p-3 text-xs font-medium border ${
              pwMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {pwMsg.text}
          </div>
        )}
      </div>

      {/* Delete ALL Voter Lists (Admin / Chief Admin only) */}
      {isAdmin && (
        <div className="bg-white border border-red-200 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-red-900">সব ভোটার তালিকা ডিলিট করুন</h3>
                <p className="text-xs text-red-700/90 mt-0.5 tabular-nums">
                  বর্তমানে সংরক্ষিত: <strong>{formatBnNumber(voterCount)}</strong> জন ভোটার ও{' '}
                  <strong>{formatBnNumber(centerCount)}</strong>টি ভোটকেন্দ্র। এটি ফায়ারবেস ক্লাউড এবং ব্রাউজার উভয় জায়গা থেকে মুছে ফেলবে।
                </p>
              </div>
            </div>

            {!showWipeConfirm && (
              <button
                type="button"
                onClick={() => setShowWipeConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" /> সব তালিকা ডিলিট করুন
              </button>
            )}
          </div>

          {showWipeConfirm && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-3">
              <p className="text-xs font-semibold text-red-900">
                নিশ্চিত করতে নিচের ঘরে ইংরেজিতে <code className="bg-white px-1.5 py-0.5 rounded border border-red-300">DELETE</code> লিখুন:
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  value={wipeInput}
                  onChange={(e) => setWipeInput(e.target.value)}
                  placeholder="DELETE"
                  className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-mono w-48"
                />
                <button
                  type="button"
                  disabled={wiping || wipeInput.trim().toUpperCase() !== 'DELETE'}
                  onClick={handleDeleteAllVoters}
                  className="rounded-lg bg-red-700 hover:bg-red-800 text-white px-4 py-2 text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {wiping
                    ? `ডিলিট হচ্ছে... (${formatBnNumber(wipeProgress)})`
                    : 'স্থায়ীভাবে সব মুছে ফেলুন'}
                </button>
                <button
                  type="button"
                  disabled={wiping}
                  onClick={() => {
                    setShowWipeConfirm(false);
                    setWipeInput('');
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
