import {
  normalizePhoneDigits,
  type AgentContract,
  type AuthorizedAgent,
} from '../types/fotres';

export const OFFICE_SEPARATION_ERROR =
  'Aksè Refize : Ou pa gen dwa patisipe nan sèvis nan biwo kote w ap travay la. Tanpri adrese w nan yon lòt biwo Fòtres Mikro Kredi.';

export function normalizeBranchKey(raw?: string | null): string {
  const s = (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!s) return '';
  if (s.includes('delma') && s.includes('24')) return 'delmas_24';
  if (s.includes('delma') && s.includes('30')) return 'delmas_30';
  if (s.includes('delma') && s.includes('32')) return 'delmas_32';
  if (s.includes('delma') && s.includes('33')) return 'delmas_33';
  if (s.includes('solino')) return 'solino';
  if (s.includes('potoprens') || s.includes('port-au-prince') || s.includes('port au prince')) {
    return 'potoprens';
  }
  return s.replace(/^biwo\s+/i, '').replace(/[^a-z0-9]+/g, '_');
}

function normalizePersonName(raw?: string | null): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface AgentWorkIdentity {
  agentCode: string;
  workZone: string;
  workBranchKey: string;
}

export function findAgentWorkIdentity(params: {
  email?: string | null;
  phone?: string | null;
  fullName?: string | null;
  authorizedAgents?: AuthorizedAgent[];
  agentContracts?: AgentContract[];
}): AgentWorkIdentity | null {
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const normPhone = normalizePhoneDigits(params.phone || '');
  const normName = normalizePersonName(params.fullName);

  for (const ag of params.authorizedAgents || []) {
    if (!ag.active) continue;
    const emailMatch = cleanEmail && ag.emailNormalized === cleanEmail;
    const phoneMatch =
      normPhone.length >= 7 &&
      (ag.phoneNormalized === normPhone || normalizePhoneDigits(ag.phone || '') === normPhone);
    const nameMatch = normName.length >= 4 && normalizePersonName(ag.fullName) === normName;

    if (emailMatch || phoneMatch || nameMatch) {
      return {
        agentCode: ag.agentCode,
        workZone: ag.zone,
        workBranchKey: normalizeBranchKey(ag.zone),
      };
    }
  }

  for (const c of params.agentContracts || []) {
    const emailMatch = cleanEmail && (c.agentEmail || '').trim().toLowerCase() === cleanEmail;
    const phoneMatch = normPhone.length >= 7 && normalizePhoneDigits(c.phone || '') === normPhone;
    const nameMatch = normName.length >= 4 && normalizePersonName(c.fullName) === normName;

    if (emailMatch || phoneMatch || nameMatch) {
      const workZone = c.zone || c.branch;
      return {
        agentCode: c.agentCode,
        workZone,
        workBranchKey: normalizeBranchKey(workZone),
      };
    }
  }

  return null;
}

export function checkOfficeSeparationConflict(params: {
  targetZoneOrBranch?: string | null;
  userEmail?: string | null;
  phone?: string | null;
  fullName?: string | null;
  authorizedAgents?: AuthorizedAgent[];
  agentContracts?: AgentContract[];
  currentAgent?: AgentContract | null;
}): {
  blocked: boolean;
  message: string;
  agentWorkZone?: string;
} {
  const targetKey = normalizeBranchKey(params.targetZoneOrBranch);
  if (!targetKey) {
    return { blocked: false, message: '' };
  }

  const matched =
    findAgentWorkIdentity({
      email: params.userEmail,
      phone: params.phone,
      fullName: params.fullName,
      authorizedAgents: params.authorizedAgents,
      agentContracts: params.agentContracts,
    }) ||
    (params.currentAgent &&
    ((params.userEmail &&
      params.currentAgent.agentEmail.trim().toLowerCase() === params.userEmail.trim().toLowerCase()) ||
      (params.phone &&
        normalizePhoneDigits(params.phone) === normalizePhoneDigits(params.currentAgent.phone)) ||
      (params.fullName &&
        normalizePersonName(params.fullName) === normalizePersonName(params.currentAgent.fullName)))
      ? {
          agentCode: params.currentAgent.agentCode,
          workZone: params.currentAgent.zone || params.currentAgent.branch,
          workBranchKey: normalizeBranchKey(params.currentAgent.zone || params.currentAgent.branch),
        }
      : null);

  if (!matched || !matched.workBranchKey) {
    return { blocked: false, message: '' };
  }

  if (matched.workBranchKey === targetKey) {
    return {
      blocked: true,
      message: OFFICE_SEPARATION_ERROR,
      agentWorkZone: matched.workZone,
    };
  }

  return {
    blocked: false,
    message: '',
    agentWorkZone: matched.workZone,
  };
}
