import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CalendarCheck2,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  PlusCircle,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatSubmissionError, runWithTrafficWaitingRoom } from '../lib/trafficGuard';
import {
  createSolidarityGroupAtomic,
  deleteSolidarityGroupAtomic,
  disburseGroupPayoutToMemberAtomic,
  joinSolidarityGroupByCodeAtomic,
  normalizeGroupInviteCode,
  recordGroupWeeklyContributionAtomic,
  startNewGroupCycleWeekAtomic,
  toggleGroupMemberWeeklyStatusAtomic,
} from '../lib/solidarityGroups';
import {
  formatGoudDecimal,
  SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY,
  type DigitalReceipt,
  type SolidarityGroup,
  type SolidarityGroupFrequency,
  type SolidarityGroupMember,
} from '../types/fotres';
import { DigitalReceiptModal } from './DigitalReceiptModal';

interface SolidarityGroupSectionProps {
  mode: 'client' | 'agent' | 'admin';
  staffName?: string;
  staffCode?: string;
  defaultBranch?: string;
  onToast?: (msg: string) => void;
}

export const SolidarityGroupSection: React.FC<SolidarityGroupSectionProps> = ({
  mode,
  staffName = 'Ajan Biwo',
  staffCode = '',
  defaultBranch = 'Biwo Delmas 24',
  onToast,
}) => {
  const { user, profile, isAdmin } = useAuth();
  const isStaff = mode === 'agent' || mode === 'admin';

  const [groups, setGroups] = useState<SolidarityGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [members, setMembers] = useState<SolidarityGroupMember[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);

  // Sub-panel mode for Create vs Join
  const [actionPanel, setActionPanel] = useState<'none' | 'create' | 'join'>('none');

  // Create group form
  const [groupName, setGroupName] = useState('');
  const [leaderName, setLeaderName] = useState(profile?.displayName || '');
  const [leaderPhone, setLeaderPhone] = useState(profile?.phone || '');
  const [contributionAmount, setContributionAmount] = useState('1000');
  const [frequencyLabel, setFrequencyLabel] =
    useState<SolidarityGroupFrequency>('Chak Semèn');
  const [maxMembers, setMaxMembers] = useState('15');
  const [joinCreatorAsMember, setJoinCreatorAsMember] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createdCodeBanner, setCreatedCodeBanner] = useState<string | null>(null);

  // Join group form
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [joinFullName, setJoinFullName] = useState(profile?.displayName || '');
  const [joinPhone, setJoinPhone] = useState(profile?.phone || '');
  const [joining, setJoining] = useState(false);

  // Staff controls state
  const [branch, setBranch] = useState<'Biwo Delmas 24' | 'Biwo Solino'>(
    defaultBranch.includes('Solino') ? 'Biwo Solino' : 'Biwo Delmas 24'
  );
  const [lateDaysPenalty, setLateDaysPenalty] = useState<Record<string, number>>({});
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [selectedPayoutMemberId, setSelectedPayoutMemberId] = useState('');
  const [payoutAmountInput, setPayoutAmountInput] = useState('');
  const [disbursingPayout, setDisbursingPayout] = useState(false);
  const [advancingWeek, setAdvancingWeek] = useState(false);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);
  const [deletingGroup, setDeletingGroup] = useState(false);

  // Feedback & Receipt Modal
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<DigitalReceipt | null>(null);

  useEffect(() => {
    if (profile?.displayName && !leaderName) setLeaderName(profile.displayName);
    if (profile?.phone && !leaderPhone) setLeaderPhone(profile.phone);
    if (profile?.displayName && !joinFullName) setJoinFullName(profile.displayName);
    if (profile?.phone && !joinPhone) setJoinPhone(profile.phone);
  }, [profile?.displayName, profile?.phone, leaderName, leaderPhone, joinFullName, joinPhone]);

  // Listen to Solidarity Groups
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setGroups([]);
      return;
    }

    setLoadingGroups(true);
    const q = isStaff
      ? query(collection(db, 'solidarityGroups'), orderBy('createdAt', 'desc'), limit(60))
      : query(
          collection(db, 'solidarityGroups'),
          where('memberUserIds', 'array-contains', user.uid),
          limit(30)
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as SolidarityGroup), id: d.id }));
        setGroups(list);
        setLoadingGroups(false);
        setSelectedGroupId((prev) => {
          if (prev && list.some((g) => g.id === prev)) return prev;
          return list[0]?.id || '';
        });
      },
      (err) => {
        setLoadingGroups(false);
        handleFirestoreError(err, OperationType.LIST, 'solidarityGroups');
      }
    );

    return () => unsub();
  }, [user, isStaff]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  // Listen to selected group members
  useEffect(() => {
    if (!selectedGroupId || !user || !user.emailVerified) {
      setMembers([]);
      return;
    }
    const membersQ = query(
      collection(db, 'solidarityGroups', selectedGroupId, 'members'),
      orderBy('payoutOrder', 'asc'),
      limit(50)
    );
    const unsub = onSnapshot(
      membersQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as SolidarityGroupMember),
          id: d.id,
        }));
        setMembers(list);
      },
      (err) => {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `solidarityGroups/${selectedGroupId}/members`
        );
      }
    );
    return () => unsub();
  }, [selectedGroupId, user]);

  const unpaidOutMembers = useMemo(
    () => members.filter((m) => m.payoutStatus === 'Poko Touche'),
    [members]
  );

  const paidOutMembers = useMemo(
    () => members.filter((m) => m.payoutStatus === 'Deja Touche'),
    [members]
  );

  useEffect(() => {
    if (!selectedGroup) {
      setSelectedPayoutMemberId('');
      setPayoutAmountInput('');
      return;
    }
    const defaultPot =
      Number(selectedGroup.contributionAmountGoud || 0) *
      Math.max(1, members.length || selectedGroup.memberCount || 1);
    setPayoutAmountInput(String(defaultPot));
    setSelectedPayoutMemberId((prev) => {
      if (prev && unpaidOutMembers.some((m) => m.id === prev)) return prev;
      return unpaidOutMembers[0]?.id || '';
    });
  }, [selectedGroup, members.length, unpaidOutMembers]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    if (type === 'ok') onToast?.(text);
  };

  const handleCopyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setCreatedCodeBanner(null);
    setCreating(true);
    try {
      const res = await runWithTrafficWaitingRoom(() =>
        createSolidarityGroupAtomic({
          groupName,
          leaderName,
          leaderPhone,
          contributionAmountGoud: Number(contributionAmount),
          frequencyLabel,
          maxMembers: Number(maxMembers),
          joinCreatorAsMember: isStaff ? joinCreatorAsMember : true,
        })
      );
      setSelectedGroupId(res.group.id);
      setCreatedCodeBanner(res.group.inviteCode);
      setGroupName('');
      setActionPanel('none');
      notify(
        'ok',
        `✅ Gwoup "${res.group.groupName}" kreye! Kòd Sekirite Envitasyon an se : ${res.group.inviteCode}`
      );
    } catch (err) {
      notify(
        'err',
        formatSubmissionError(err, 'Erè pandan kreyasyon gwoup solidarite a.')
      );
    } finally {
      setCreating(false);
    }
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setJoining(true);
    try {
      const res = await runWithTrafficWaitingRoom(() =>
        joinSolidarityGroupByCodeAtomic({
          inviteCode: inviteCodeInput,
          fullName: joinFullName,
          phone: joinPhone,
          isStaffAdd: isStaff,
        })
      );
      setSelectedGroupId(res.group.id);
      setInviteCodeInput('');
      if (isStaff) {
        setJoinFullName('');
        setJoinPhone('');
      }
      setActionPanel('none');
      notify(
        'ok',
        `✅ ${res.member.fullName} antre nan gwoup "${res.group.groupName}" (${res.group.inviteCode})!`
      );
    } catch (err) {
      notify(
        'err',
        formatSubmissionError(err, 'Erè pandan enskripsyon nan gwoup la.')
      );
    } finally {
      setJoining(false);
    }
  };

  const handleRecordContribution = async (member: SolidarityGroupMember) => {
    if (!selectedGroup) return;
    setBusyMemberId(member.id);
    setFeedback(null);
    try {
      const extraLateDays = Math.max(0, Number(lateDaysPenalty[member.id] || 0));
      const totalAmount =
        Number(selectedGroup.contributionAmountGoud || 0) +
        extraLateDays * SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY;
      const res = await runWithTrafficWaitingRoom(() =>
        recordGroupWeeklyContributionAtomic({
          group: selectedGroup,
          member,
          amountGoud: totalAmount,
          branch,
          agentCode: staffCode || staffName,
          agentName: staffName,
          includeLateFee: extraLateDays > 0,
        })
      );
      setActiveReceipt(res.receipt);
      notify(
        'ok',
        `✅ Pèman ${formatGoudDecimal(totalAmount)} Goud anrejistre pou ${member.fullName} (${res.receipt.receiptNumber})!`
      );
    } catch (err) {
      notify(
        'err',
        formatSubmissionError(err, 'Erè pandan ankesman pèman gwoup la.')
      );
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleToggleWeeklyStatus = async (
    member: SolidarityGroupMember,
    nextStatus: 'Peye' | 'An Reta'
  ) => {
    if (!selectedGroup) return;
    setBusyMemberId(member.id);
    try {
      await runWithTrafficWaitingRoom(() =>
        toggleGroupMemberWeeklyStatusAtomic({
          groupId: selectedGroup.id,
          memberId: member.id,
          weeklyStatus: nextStatus,
        })
      );
      notify(
        'ok',
        `Estati ${member.fullName} mete ajou sou "${nextStatus}".`
      );
    } catch (err) {
      notify('err', formatSubmissionError(err, 'Erè mizajou estati.'));
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleAdvanceCycleWeek = async () => {
    if (!selectedGroup) return;
    setAdvancingWeek(true);
    try {
      const w = await runWithTrafficWaitingRoom(() =>
        startNewGroupCycleWeekAtomic(selectedGroup.id)
      );
      notify('ok', `📅 Nouvo semèn (#${w}) aktive pou gwoup "${selectedGroup.groupName}".`);
    } catch (err) {
      notify('err', formatSubmissionError(err, 'Erè chanjman semèn.'));
    } finally {
      setAdvancingWeek(false);
    }
  };

  const handleDisbursePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !selectedPayoutMemberId) return;
    const targetMember = unpaidOutMembers.find((m) => m.id === selectedPayoutMemberId);
    if (!targetMember) return;

    setDisbursingPayout(true);
    setFeedback(null);
    try {
      const res = await runWithTrafficWaitingRoom(() =>
        disburseGroupPayoutToMemberAtomic({
          group: selectedGroup,
          member: targetMember,
          payoutAmountGoud: Number(payoutAmountInput),
          branch,
          agentCode: staffCode || staffName,
          agentName: staffName,
        })
      );
      setActiveReceipt(res.receipt);
      notify(
        'ok',
        `🎉 Remèt kòb ${formatGoudDecimal(Number(payoutAmountInput))} Goud valide pou ${targetMember.fullName}! Resi: ${res.receiptNumber}`
      );
    } catch (err) {
      notify(
        'err',
        formatSubmissionError(err, 'Erè pandan remèt kòb gwoup la.')
      );
    } finally {
      setDisbursingPayout(false);
    }
  };

  const handleDeleteGroup = async (group: SolidarityGroup) => {
    setDeletingGroup(true);
    try {
      await deleteSolidarityGroupAtomic(group);
      setConfirmDeleteGroupId(null);
      notify('ok', `🗑️ Gwoup "${group.groupName}" (${group.inviteCode}) siprime.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Erè sipresyon gwoup la.');
    } finally {
      setDeletingGroup(false);
    }
  };

  if (!user || !user.emailVerified) {
    return (
      <section className="rounded-3xl border-2 border-[#0B2241]/15 bg-white p-6 space-y-3 shadow-xs text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-left">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              🤝 Sòl Rezo &amp; Gwoup Solidarite Fòtres
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Konekte ak kont verifye w la pou w kreye yon gwoup (egzanp : Obi Sòl 15 Moun) oswa antre nan yon gwoup ak Kòd Sekirite envitasyon w lan (egz : GRP-001).
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border-2 border-[#0B2241]/15 bg-white p-5 sm:p-6 space-y-5 shadow-xs text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
              100% Transparan · Pa Gen Plas Anonim · Kòd Envitasyon Sekirize
            </p>
            <h2 className="text-base sm:text-xl font-extrabold text-[#0B2241]">
              🤝 Sòl Rezo &amp; Gwoup Solidarite ({groups.length})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Kreye gwoup solidarite, pataje kòd envitasyon an ak manm ou yo, epi swiv non konplè tout moun ki peye, moun ki an reta, ak moun ki touche nan biwo a.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActionPanel((p) => (p === 'create' ? 'none' : 'create'))}
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>Kreye yon Gwoup</span>
          </button>
          <button
            type="button"
            onClick={() => setActionPanel((p) => (p === 'join' ? 'none' : 'join'))}
            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>{isStaff ? 'Ajoute Manm ak Kòd' : 'Antre ak Kòd Sekirite'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-bold flex items-center gap-2 text-left ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Newly Created Invite Code Highlight */}
      {createdCodeBanner && (
        <div className="rounded-2xl border-2 border-[#137A4B] bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3 text-left">
          <div className="text-left">
            <p className="text-xs font-extrabold text-[#137A4B]">
              🔐 Kòd Sekirite Envitasyon Gwoup Ou a Prè :
            </p>
            <p className="text-lg font-mono font-black text-[#0B2241] mt-0.5">
              {createdCodeBanner}
            </p>
            <p className="text-[11px] text-slate-600">
              Voye kòd sa a sèlman bay moun ou envite nan gwoup la pou yo ka antre ladan l.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyInviteCode(createdCodeBanner)}
            className="h-9 px-3.5 rounded-xl bg-[#0B2241] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copiedCode === createdCodeBanner ? 'Kopye ✓' : 'Kopye Kòd la'}</span>
          </button>
        </div>
      )}

      {/* Create Group Form */}
      {actionPanel === 'create' && (
        <form
          onSubmit={(e) => void handleCreateGroup(e)}
          className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4 text-left"
        >
          <div className="flex items-center justify-between gap-2 text-left">
            <h3 className="text-sm font-extrabold text-[#0B2241]">
              ➕ Kreye yon Nouvo Gwoup Solidarite / Sòl Rezo
            </h3>
            <button
              type="button"
              onClick={() => setActionPanel('none')}
              className="text-xs font-bold text-slate-500 hover:text-[#0B2241]"
            >
              Fèmen
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Non Gwoup la *
              </label>
              <input
                type="text"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Egz: Obi Sòl 15 Moun"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241] font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Non Konplè Chèf Gwoup la *
              </label>
              <input
                type="text"
                required
                value={leaderName}
                onChange={(e) => setLeaderName(e.target.value)}
                placeholder="Non konplè chèf gwoup la"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241] font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Telefòn Chèf Gwoup la
              </label>
              <input
                type="tel"
                value={leaderPhone}
                onChange={(e) => setLeaderPhone(e.target.value)}
                placeholder="+509 XXXX-XXXX"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Montan Kontribisyon (Goud) *
              </label>
              <input
                type="number"
                required
                min={50}
                max={1000000}
                value={contributionAmount}
                onChange={(e) => setContributionAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241] font-extrabold tabular-nums"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Frekans Pèman
              </label>
              <select
                value={frequencyLabel}
                onChange={(e) => setFrequencyLabel(e.target.value as SolidarityGroupFrequency)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241] font-bold"
              >
                <option value="Chak Semèn">Chak Semèn</option>
                <option value="Chak 2 Semèn">Chak 2 Semèn</option>
                <option value="Chak Mwa">Chak Mwa</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Kapasite Maksimòm Manm *
              </label>
              <input
                type="number"
                required
                min={2}
                max={50}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241] font-bold tabular-nums"
              />
            </div>
          </div>

          {isStaff && (
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={joinCreatorAsMember}
                onChange={(e) => setJoinCreatorAsMember(e.target.checked)}
              />
              <span>Ajoute Chèf Gwoup la kòm Premye Manm (#1) otomatikman</span>
            </label>
          )}

          <div className="flex justify-start">
            <button
              type="submit"
              disabled={creating}
              className="h-10 px-5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
              <span>{creating ? 'Ap kreye...' : 'Kreye Gwoup & Jenere Kòd Sekirite'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Join Group with Security Invite Code Form */}
      {actionPanel === 'join' && (
        <form
          onSubmit={(e) => void handleJoinGroup(e)}
          className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5 space-y-4 text-left"
        >
          <div className="flex items-center justify-between gap-2 text-left">
            <h3 className="text-sm font-extrabold text-[#0B2241]">
              🔐 {isStaff ? 'Enskri yon Manm nan yon Gwoup ak Kòd Sekirite' : 'Antre nan yon Gwoup ak Kòd Sekirite'}
            </h3>
            <button
              type="button"
              onClick={() => setActionPanel('none')}
              className="text-xs font-bold text-slate-500 hover:text-[#0B2241]"
            >
              Fèmen
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Kòd Envitasyon Gwoup la *
              </label>
              <input
                type="text"
                required
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(normalizeGroupInviteCode(e.target.value))}
                placeholder="Egz: GRP-001"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-extrabold text-[#0B2241]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Non Konplè Manm lan *
              </label>
              <input
                type="text"
                required
                value={joinFullName}
                onChange={(e) => setJoinFullName(e.target.value)}
                placeholder="Non & Siyati konplè"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold text-[#0B2241]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Nimewo Telefòn (WhatsApp) *
              </label>
              <input
                type="tel"
                required
                value={joinPhone}
                onChange={(e) => setJoinPhone(e.target.value)}
                placeholder="+509 XXXX-XXXX"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-[#0B2241]"
              />
            </div>
          </div>

          <div className="flex justify-start">
            <button
              type="submit"
              disabled={joining}
              className="h-10 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {joining ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>{joining ? 'Ap ajoute...' : 'Konfime Antre nan Gwoup la'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Group Selector Pills */}
      {loadingGroups ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 flex items-center gap-2 text-left">
          <Loader2 className="w-4 h-4 animate-spin text-[#0B2241]" />
          <span>Ap chaje gwoup solidarite yo...</span>
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2 text-left">
          <p className="text-sm font-extrabold text-[#0B2241]">
            Ou poko fè pati okenn Gwoup Solidarite pou kounye a.
          </p>
          <p className="text-xs text-slate-600">
            Peze <strong>« Kreye yon Gwoup »</strong> pou lanse pwòp sòl rezo pa w, oubyen peze{' '}
            <strong>« Antre ak Kòd Sekirite »</strong> epi tape kòd envitasyon chèf gwoup la ba w la (egzanp : GRP-001).
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-left">
            {groups.map((g) => {
              const active = g.id === selectedGroupId;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroupId(g.id)}
                  className={`px-3.5 py-2.5 rounded-2xl border text-xs font-extrabold text-left transition-colors ${
                    active
                      ? 'bg-[#0B2241] text-white border-[#0B2241]'
                      : 'bg-slate-50 text-[#0B2241] border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="block">{g.groupName}</span>
                  <span
                    className={`block text-[10px] font-mono mt-0.5 ${
                      active ? 'text-[#FACC15]' : 'text-[#137A4B]'
                    }`}
                  >
                    {g.inviteCode} · {formatGoudDecimal(g.contributionAmountGoud)} G · {g.memberCount}/{g.maxMembers} manm
                  </span>
                </button>
              );
            })}
          </div>

          {selectedGroup && (
            <div className="space-y-5 text-left">
              {/* Selected Group Summary + Solidarity Rules Card */}
              <div className="grid lg:grid-cols-2 gap-4 text-left">
                {/* Group Info Card */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 space-y-3 text-left">
                  <div className="flex flex-wrap items-start justify-between gap-2 text-left">
                    <div className="text-left">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#0B2241] text-[#FACC15] font-mono text-[11px] font-extrabold">
                        {selectedGroup.inviteCode}
                      </span>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#0B2241] mt-1">
                        {selectedGroup.groupName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Chèf Gwoup : <strong className="text-[#0B2241]">{selectedGroup.leaderName}</strong> ·{' '}
                        {selectedGroup.frequencyLabel}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyInviteCode(selectedGroup.inviteCode)}
                        className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[#0B2241] text-[11px] font-extrabold inline-flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>
                          {copiedCode === selectedGroup.inviteCode ? 'Kopye ✓' : `Kopye ${selectedGroup.inviteCode}`}
                        </span>
                      </button>
                      {isAdmin && (
                        <>
                          {confirmDeleteGroupId === selectedGroup.id ? (
                            <button
                              type="button"
                              disabled={deletingGroup}
                              onClick={() => void handleDeleteGroup(selectedGroup)}
                              className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-extrabold inline-flex items-center gap-1"
                            >
                              <span>{deletingGroup ? 'Ap efase...' : 'Konfime Siprime'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGroupId(selectedGroup.id)}
                              className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-extrabold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Siprime Gwoup</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums text-left">
                    <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                      <span className="block text-[10px] text-slate-500 font-bold">Kontribisyon</span>
                      <strong className="text-[#0B2241]">
                        {formatGoudDecimal(selectedGroup.contributionAmountGoud)} G
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                      <span className="block text-[10px] text-slate-500 font-bold">Manm Aktif</span>
                      <strong className="text-[#137A4B]">
                        {members.length} / {selectedGroup.maxMembers}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                      <span className="block text-[10px] text-slate-500 font-bold">Kès Garanti / Balans</span>
                      <strong className="text-[#0B2241]">
                        {formatGoudDecimal(selectedGroup.guaranteeFundGoud)} G
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Solidarity Rules & Group Guarantee Card */}
                <div className="rounded-2xl border-2 border-[#064E3B]/25 bg-emerald-50/60 p-4 space-y-2.5 text-left">
                  <div className="flex items-center gap-2 text-left">
                    <ShieldCheck className="w-5 h-5 text-[#137A4B] shrink-0" />
                    <h4 className="text-sm font-extrabold text-[#0B2241]">
                      📜 Règ Disiplin Gwoup la &amp; Kès Garanti Solidarite
                    </h4>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 text-left">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                      <span>
                        <strong>Garanti solidè ant manm yo :</strong> Chak manm angaje l pou sipòte gwoup la ak kès garanti a pou sik la mache san blokaj.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Amann Reta :</strong>{' '}
                        <strong className="text-red-700">
                          {selectedGroup.lateFeePerDayGoud || SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY} Goud/jou pou reta
                        </strong>{' '}
                        sou chak jou ki pase aprè dat peman semèn nan.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Banknote className="w-4 h-4 text-[#0B2241] shrink-0 mt-0.5" />
                      <span>
                        <strong>Règ Strik Pèman :</strong>{' '}
                        <strong className="text-[#0B2241]">
                          Tout peman fèt sèlman nan biwo a
                        </strong>{' '}
                        devan kesye ofisyèl Fòtres Mikro Kredi ak resi enprime/dijital (#RES-XXXX). Pa bay pèsonn kòb nan lari.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Staff Control Panel (Cashier & Admin) */}
              {isStaff && (
                <div className="rounded-2xl border-2 border-[#0B2241]/20 bg-sky-50/70 p-4 sm:p-5 space-y-4 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 pb-3 text-left">
                    <div className="text-left">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-800">
                        Kontwòl Kesye Biwo &amp; Administrasyon · Semèn #{selectedGroup.currentWeek || 1}
                      </p>
                      <h4 className="text-sm font-extrabold text-[#0B2241]">
                        💳 Ankese Pèman Semèn nan &amp; Remèt Kòb Bay yon Manm ak Resi Ofisyèl
                      </h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={branch}
                        onChange={(e) =>
                          setBranch(e.target.value as 'Biwo Delmas 24' | 'Biwo Solino')
                        }
                        className="h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                      >
                        <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                        <option value="Biwo Solino">Biwo Solino</option>
                      </select>
                      <button
                        type="button"
                        disabled={advancingWeek}
                        onClick={() => void handleAdvanceCycleWeek()}
                        className="h-9 px-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-[#0B2241] text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${advancingWeek ? 'animate-spin' : ''}`} />
                        <span>Nouvo Semèn (Avanse Sik)</span>
                      </button>
                    </div>
                  </div>

                  {/* Direct Payout Handover to a Selected Member from "Moun ki Poko Touche yo" */}
                  <form
                    onSubmit={(e) => void handleDisbursePayout(e)}
                    className="rounded-xl bg-white border border-sky-200 p-3.5 space-y-3 text-left"
                  >
                    <p className="text-xs font-extrabold text-[#0B2241] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#137A4B]" />
                      <span>
                        Chwazi Non yon Manm nan « Moun ki Poko Touche yo » pou Remèt li Kòb la :
                      </span>
                    </p>
                    {unpaidOutMembers.length === 0 ? (
                      <p className="text-xs text-[#137A4B] font-bold">
                        ✅ Tout manm nan gwoup sa a deja touche tou pa yo!
                      </p>
                    ) : (
                      <div className="grid sm:grid-cols-3 gap-2.5 items-end text-xs">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Manm ki Poko Touche *
                          </label>
                          <select
                            required
                            value={selectedPayoutMemberId}
                            onChange={(e) => setSelectedPayoutMemberId(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-extrabold text-[#0B2241]"
                          >
                            {unpaidOutMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                #{m.payoutOrder} · {m.fullName} (Dat: {m.expectedPayoutDate})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Montan pou Remèt (Goud) *
                          </label>
                          <input
                            type="number"
                            required
                            min={50}
                            value={payoutAmountInput}
                            onChange={(e) => setPayoutAmountInput(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-extrabold text-[#0B2241] tabular-nums"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={disbursingPayout}
                          className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          {disbursingPayout ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ReceiptText className="w-4 h-4" />
                          )}
                          <span>
                            {disbursingPayout
                              ? 'Ap valide...'
                              : 'Valide & Remèt Kòb (Resi Ofisyèl)'}
                          </span>
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              )}

              {/* 100% Transparent Member Table Split Into 2 Clear Lists */}
              <div className="grid lg:grid-cols-2 gap-4 text-left">
                {/* LIST 1: Moun ki Poko Touche yo */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden text-left">
                  <div className="bg-[#0B2241] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="text-left">
                      <h4 className="text-xs sm:text-sm font-extrabold">
                        ⏳ Moun ki Poko Touche yo ({unpaidOutMembers.length})
                      </h4>
                      <p className="text-[11px] text-slate-300">
                        Non konplè, dat sipoze touche &amp; estati pèman semèn #{selectedGroup.currentWeek || 1}
                      </p>
                    </div>
                  </div>

                  {unpaidOutMembers.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-left">
                      Pa gen okenn manm ki rete ap tann tou pa yo nan lis sa a.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {unpaidOutMembers.map((m) => {
                        const isBusy = busyMemberId === m.id;
                        const lateDays = lateDaysPenalty[m.id] || 0;
                        return (
                          <div key={m.id} className="p-3.5 space-y-2 text-xs text-left">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-left">
                                <p className="font-extrabold text-[#0B2241] text-sm">
                                  #{m.payoutOrder} · {m.fullName}
                                </p>
                                <p className="text-[11px] text-slate-600">
                                  Tel: {m.phone} · 📅 Dat sipoze touche:{' '}
                                  <strong className="text-[#0B2241]">{m.expectedPayoutDate}</strong>
                                </p>
                              </div>

                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                                  m.weeklyStatus === 'Peye'
                                    ? 'bg-emerald-100 border-emerald-300 text-[#137A4B]'
                                    : 'bg-red-100 border-red-300 text-red-700'
                                }`}
                              >
                                {m.weeklyStatus === 'Peye' ? '✅ Peye' : '🔴 An Reta'}
                              </span>
                            </div>

                            {m.lastContributionReceipt && (
                              <p className="text-[11px] text-slate-500">
                                Dènye resi : <span className="font-mono font-bold">{m.lastContributionReceipt}</span> ({m.lastPaidAtLabel})
                              </p>
                            )}

                            {isStaff && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <select
                                  value={lateDays}
                                  onChange={(e) =>
                                    setLateDaysPenalty((prev) => ({
                                      ...prev,
                                      [m.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="h-8 px-2 rounded-lg border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B2241]"
                                  aria-label="Jou reta"
                                >
                                  <option value={0}>San amann reta</option>
                                  <option value={1}>+1 jou reta (+50 G)</option>
                                  <option value={2}>+2 jou reta (+100 G)</option>
                                  <option value={3}>+3 jou reta (+150 G)</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleRecordContribution(m)}
                                  className="h-8 px-3 rounded-lg bg-[#137A4B] hover:bg-[#0f643d] text-white text-[11px] font-extrabold disabled:opacity-60"
                                >
                                  {isBusy
                                    ? 'Ap ankese...'
                                    : `+ Ankese ${formatGoudDecimal(
                                        selectedGroup.contributionAmountGoud +
                                          lateDays * SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY
                                      )} G (Peye)`}
                                </button>
                                {m.weeklyStatus === 'Peye' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleWeeklyStatus(m, 'An Reta')}
                                    className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-bold"
                                  >
                                    Make An Reta
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* LIST 2: Moun ki Deja Touche yo */}
                <div className="rounded-2xl border border-emerald-200 bg-white overflow-hidden text-left">
                  <div className="bg-[#064E3B] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="text-left">
                      <h4 className="text-xs sm:text-sm font-extrabold">
                        ✅ Moun ki Deja Touche yo ({paidOutMembers.length})
                      </h4>
                      <p className="text-[11px] text-emerald-100">
                        Non konplè, dat yo te touche &amp; nimewo resi ofisyèl + estati pèman semèn nan
                      </p>
                    </div>
                  </div>

                  {paidOutMembers.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-left">
                      Poko gen manm ki touche nan gwoup sa a pou kounye a.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {paidOutMembers.map((m) => {
                        const isBusy = busyMemberId === m.id;
                        const lateDays = lateDaysPenalty[m.id] || 0;
                        return (
                          <div key={m.id} className="p-3.5 space-y-2 text-xs text-left bg-emerald-50/30">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-left">
                                <p className="font-extrabold text-[#0B2241] text-sm">
                                  #{m.payoutOrder} · {m.fullName}
                                </p>
                                <p className="text-[11px] text-slate-700">
                                  <CalendarCheck2 className="w-3.5 h-3.5 inline mr-1 text-[#137A4B]" />
                                  Touche le : <strong>{m.paidOutDate}</strong> · Montan:{' '}
                                  <strong className="text-[#137A4B]">
                                    {formatGoudDecimal(m.payoutAmountGoud)} Goud
                                  </strong>
                                </p>
                                <p className="text-[11px] text-slate-600">
                                  Resi Ofisyèl :{' '}
                                  <span className="font-mono font-extrabold text-[#0B2241]">
                                    {m.payoutReceiptNumber || 'RESI-BIWO'}
                                  </span>
                                </p>
                              </div>

                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                                  m.weeklyStatus === 'Peye'
                                    ? 'bg-emerald-100 border-emerald-300 text-[#137A4B]'
                                    : 'bg-red-100 border-red-300 text-red-700'
                                }`}
                              >
                                {m.weeklyStatus === 'Peye' ? '✅ Peye' : '🔴 An Reta'}
                              </span>
                            </div>

                            {isStaff && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <select
                                  value={lateDays}
                                  onChange={(e) =>
                                    setLateDaysPenalty((prev) => ({
                                      ...prev,
                                      [m.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="h-8 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-[#0B2241]"
                                  aria-label="Jou reta"
                                >
                                  <option value={0}>San amann reta</option>
                                  <option value={1}>+1 jou reta (+50 G)</option>
                                  <option value={2}>+2 jou reta (+100 G)</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleRecordContribution(m)}
                                  className="h-8 px-3 rounded-lg bg-[#137A4B] hover:bg-[#0f643d] text-white text-[11px] font-extrabold disabled:opacity-60"
                                >
                                  {isBusy
                                    ? 'Ap ankese...'
                                    : `+ Ankese ${formatGoudDecimal(
                                        selectedGroup.contributionAmountGoud +
                                          lateDays * SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY
                                      )} G (Peye)`}
                                </button>
                                {m.weeklyStatus === 'Peye' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleWeeklyStatus(m, 'An Reta')}
                                    className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-bold"
                                  >
                                    Make An Reta
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <DigitalReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </section>
  );
};
