import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ALL_FEATURE_PERMISSIONS,
  DEFAULT_REPORT_BRAND_CONFIG,
  DEFAULT_ROLE_PERMISSIONS,
  VOLUMETRIC_LIMITS,
  type AdminAuditLogEntry,
  type AssessmentMediaId,
  type AssessmentMediaRecord,
  type AuditLogEntry,
  type ClientAssessment,
  type ClientFinalReportSnapshot,
  type ClientFormInvite,
  type ClientLead,
  type ClientLeadSource,
  type ClientLeadStatus,
  type ClientStatusLink,
  type CounsellingSessionInfo,
  type DeliveryStatus,
  type FeaturePermission,
  type LockedReportDocument,
  type MemberStatus,
  type NurtureStep,
  type PaymentStatus,
  type PrRelationshipStatus,
  type ReportBrandConfig,
  type ReportCanvasElement,
  type ReportChecklistState,
  type ReportVersionRecord,
  type ReportVisualOverrides,
  type SkillId,
  type SkillVerificationRecord,
  type SkillVersionRecord,
  type StaffDirectoryEntry,
  type StaffRole,
  type TeamMember,
  type TeamMemberCV,
  type TeamRole,
  type UserInvitation,
} from '../types/ekasa';
import { auth, db, handleFirestoreError, OperationType, resilientGetDoc } from './firebase';

const BOOTSTRAP_ADMIN_EMAIL = 'archpointskill@gmail.com';

function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function createSafeId(prefix: string): string {
  const random = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${prefix}_${Date.now()}_${random}`;
}

function sanitizeVisualOverrides(raw?: ReportVisualOverrides | null): ReportVisualOverrides {
  if (!raw) return {};

  const pageBackgrounds: Record<string, string> = {};
  if (raw.pageBackgrounds && typeof raw.pageBackgrounds === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(raw.pageBackgrounds)) {
      if (count >= 12) break;
      if (typeof v === 'string' && v.length > 10 && v.length <= 260000) {
        pageBackgrounds[sanitizeString(k, 64)] = v;
        count++;
      }
    }
  }

  const inlineTextEdits: Record<string, string> = {};
  if (raw.inlineTextEdits && typeof raw.inlineTextEdits === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(raw.inlineTextEdits)) {
      if (count >= 240) break;
      if (typeof v === 'string') {
        inlineTextEdits[sanitizeString(k, 80)] = v.slice(0, 4000);
        count++;
      }
    }
  }

  const imageOverrides: Record<string, string> = {};
  if (raw.imageOverrides && typeof raw.imageOverrides === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(raw.imageOverrides)) {
      if (count >= 16) break;
      if (typeof v === 'string' && v.length > 10 && v.length <= 220000) {
        imageOverrides[sanitizeString(k, 80)] = v;
        count++;
      }
    }
  }

  const pageOrder = Array.isArray(raw.pageOrder)
    ? raw.pageOrder
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => sanitizeString(id, 64))
        .slice(0, 40)
    : undefined;

  const hiddenPageIds = Array.isArray(raw.hiddenPageIds)
    ? raw.hiddenPageIds
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => sanitizeString(id, 64))
        .slice(0, 40)
    : undefined;

  const canvasElements: ReportCanvasElement[] = Array.isArray(raw.canvasElements)
    ? raw.canvasElements
        .filter((el) => el && typeof el.id === 'string' && typeof el.pageId === 'string')
        .slice(0, 40)
        .map((el) => ({
          id: sanitizeString(el.id, 64),
          pageId: sanitizeString(el.pageId, 64),
          type:
            el.type === 'heading' || el.type === 'image' || el.type === 'badge'
              ? el.type
              : 'text',
          xPct: Math.max(0, Math.min(95, Number(el.xPct) || 0)),
          yPct: Math.max(0, Math.min(95, Number(el.yPct) || 0)),
          widthPct: Math.max(8, Math.min(96, Number(el.widthPct) || 32)),
          ...(typeof el.text === 'string' ? { text: el.text.slice(0, 2000) } : {}),
          ...(typeof el.imageDataUrl === 'string' && el.imageDataUrl.length <= 200000
            ? { imageDataUrl: el.imageDataUrl }
            : {}),
          ...(typeof el.fontSize === 'number'
            ? { fontSize: Math.max(9, Math.min(48, Math.round(el.fontSize))) }
            : {}),
          ...(el.fontWeight === 'normal' || el.fontWeight === 'semibold' || el.fontWeight === 'bold'
            ? { fontWeight: el.fontWeight }
            : {}),
          ...(el.textAlign === 'left' || el.textAlign === 'center' || el.textAlign === 'right'
            ? { textAlign: el.textAlign }
            : {}),
          ...(typeof el.color === 'string' ? { color: sanitizeString(el.color, 32) } : {}),
          ...(typeof el.backgroundColor === 'string'
            ? { backgroundColor: sanitizeString(el.backgroundColor, 32) }
            : {}),
          ...(typeof el.borderColor === 'string'
            ? { borderColor: sanitizeString(el.borderColor, 32) }
            : {}),
          ...(typeof el.borderRadius === 'number'
            ? { borderRadius: Math.max(0, Math.min(40, Math.round(el.borderRadius))) }
            : {}),
          ...(typeof el.opacity === 'number'
            ? { opacity: Math.max(0.1, Math.min(1, Number(el.opacity))) }
            : {}),
          ...(typeof el.zIndex === 'number'
            ? { zIndex: Math.max(1, Math.min(50, Math.round(el.zIndex))) }
            : {}),
        }))
    : [];

  return {
    ...(Object.keys(pageBackgrounds).length > 0 ? { pageBackgrounds } : {}),
    ...(typeof raw.hideDefaultCorners === 'boolean'
      ? { hideDefaultCorners: raw.hideDefaultCorners }
      : {}),
    ...(pageOrder && pageOrder.length > 0 ? { pageOrder } : {}),
    ...(hiddenPageIds && hiddenPageIds.length > 0 ? { hiddenPageIds } : {}),
    ...(Object.keys(inlineTextEdits).length > 0 ? { inlineTextEdits } : {}),
    ...(Object.keys(imageOverrides).length > 0 ? { imageOverrides } : {}),
    ...(canvasElements.length > 0 ? { canvasElements } : {}),
  };
}

export class AssessmentRepository {
  public static async ensureCurrentUserProfile(options?: {
    portalChoice?: 'client' | 'staff';
    requestedStaffRole?: Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>;
    userInviteId?: string | null;
  }): Promise<TeamMember> {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Authenticated verified Google account required.');
    }

    const memberPath = `teamMembers/${user.uid}`;
    const isBootstrapAdmin = user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;

    let snap;
    try {
      snap = await getDoc(doc(db, 'teamMembers', user.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, memberPath);
    }

    try {
      if (snap.exists()) {
        const existing = snap.data() as TeamMember;
        if (isBootstrapAdmin && (existing.role !== 'super_admin' || existing.status !== 'active')) {
          const batch = writeBatch(db);
          batch.set(doc(db, 'admins', user.uid), {
            uid: user.uid,
            email: user.email,
            level: 'super_admin',
            grantedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'teamMembers', user.uid), {
            role: 'super_admin',
            status: 'active',
            featurePermissions: ALL_FEATURE_PERMISSIONS,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'staffDirectory', user.uid), {
            uid: user.uid,
            displayName: existing.displayName,
            role: 'super_admin',
            status: 'active',
            specialty: existing.specialty || 'Super Administrator',
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          return {
            ...existing,
            role: 'super_admin',
            status: 'active',
            featurePermissions: ALL_FEATURE_PERMISSIONS,
          };
        }
        return existing;
      }

      const displayName = sanitizeString(
        user.displayName || user.email.split('@')[0] || 'User',
        VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX
      );

      if (isBootstrapAdmin) {
        const batch = writeBatch(db);
        const newSuperAdmin: TeamMember = {
          uid: user.uid,
          displayName,
          email: user.email,
          role: 'super_admin',
          status: 'active',
          featurePermissions: ALL_FEATURE_PERMISSIONS,
          specialty: 'Super Administrator — Arch Point Wellness Pvt. Ltd.',
          designation: 'Managing Director & Super Admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        batch.set(doc(db, 'admins', user.uid), {
          uid: user.uid,
          email: user.email,
          level: 'super_admin',
          grantedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'teamMembers', user.uid), newSuperAdmin);
        batch.set(doc(db, 'staffDirectory', user.uid), {
          uid: user.uid,
          displayName,
          role: 'super_admin',
          status: 'active',
          specialty: newSuperAdmin.specialty,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        return newSuperAdmin;
      }

      // Check for a Super-Admin-generated pre-provisioned UserInvitation matching this verified Google email
      const emailLower = user.email.trim().toLowerCase();
      let matchedInvite: UserInvitation | null = null;

      if (options?.userInviteId && /^[a-zA-Z0-9_-]{8,128}$/.test(options.userInviteId)) {
        try {
          const directInviteSnap = await getDoc(doc(db, 'userInvitations', options.userInviteId));
          if (directInviteSnap.exists()) {
            const candidate = directInviteSnap.data() as UserInvitation;
            if (candidate.status === 'pending_claim' && candidate.emailLower === emailLower) {
              matchedInvite = candidate;
            }
          }
        } catch {
          // Ignore if direct invite belongs to a different email or does not exist
        }
      }

      if (!matchedInvite) {
        try {
          const inviteQuery = query(
            collection(db, 'userInvitations'),
            where('emailLower', '==', emailLower),
            limit(5)
          );
          const inviteSnap = await getDocs(inviteQuery);
          for (const d of inviteSnap.docs) {
            const candidate = d.data() as UserInvitation;
            if (candidate.status === 'pending_claim') {
              matchedInvite = candidate;
              break;
            }
          }
        } catch {
          // Non-fatal; fall through to standard registration
        }
      }

      if (matchedInvite) {
        const invitedName = sanitizeString(
          matchedInvite.displayName || displayName,
          VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX
        );
        const invitedMember: TeamMember = {
          uid: user.uid,
          displayName: invitedName,
          email: user.email,
          role: matchedInvite.role,
          status: matchedInvite.initialStatus,
          featurePermissions: matchedInvite.featurePermissions,
          provisionedByInviteId: matchedInvite.inviteId,
          ...(matchedInvite.designation ? { designation: matchedInvite.designation } : {}),
          ...(matchedInvite.specialty ? { specialty: matchedInvite.specialty } : {}),
          ...(matchedInvite.phone ? { phone: matchedInvite.phone } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const batch = writeBatch(db);
        batch.set(doc(db, 'teamMembers', user.uid), invitedMember);
        batch.update(doc(db, 'userInvitations', matchedInvite.inviteId), {
          status: 'claimed',
          claimedByUid: user.uid,
          claimedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (matchedInvite.role !== 'client') {
          batch.set(doc(db, 'staffDirectory', user.uid), {
            uid: user.uid,
            displayName: invitedName,
            role: matchedInvite.role,
            status: matchedInvite.initialStatus,
            ...(matchedInvite.specialty ? { specialty: matchedInvite.specialty } : {}),
            updatedAt: serverTimestamp(),
          });
        }

        if (
          (matchedInvite.role === 'admin' || matchedInvite.role === 'super_admin') &&
          matchedInvite.initialStatus === 'active'
        ) {
          batch.set(doc(db, 'admins', user.uid), {
            uid: user.uid,
            email: user.email,
            level: matchedInvite.role,
            grantedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        return invitedMember;
      }

      const isClientRegistration = options?.portalChoice === 'client';
      const role: TeamRole = isClientRegistration
        ? 'client'
        : options?.requestedStaffRole || 'counsellor';
      const status: MemberStatus = isClientRegistration ? 'active' : 'pending';

      const newMember: TeamMember = {
        uid: user.uid,
        displayName,
        email: user.email,
        role,
        status,
        featurePermissions: isClientRegistration
          ? []
          : DEFAULT_ROLE_PERMISSIONS[role].filter((p) => p !== 'team_admin_panel'),
        specialty: isClientRegistration
          ? 'EKASA Assessment Client'
          : role === 'employee'
            ? 'Client Onboarding & Payment Desk'
            : role === 'it_processor'
              ? 'IT Assessment Processing'
              : 'Senior EKASA Counsellor',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'teamMembers', user.uid), newMember);
      return newMember;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, memberPath);
    }
  }

  public static async listTeamMembers(): Promise<TeamMember[]> {
    const path = 'teamMembers';
    try {
      const q = query(collection(db, path), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as TeamMember);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async listStaffDirectory(): Promise<StaffDirectoryEntry[]> {
    const path = 'staffDirectory';
    try {
      const q = query(collection(db, path), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as StaffDirectoryEntry);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async updateTeamMemberRoleAndStatus(
    targetUid: string,
    role: TeamRole,
    status: MemberStatus,
    actor?: TeamMember
  ): Promise<void> {
    const path = `teamMembers/${targetUid}`;
    try {
      const memberSnap = await getDoc(doc(db, 'teamMembers', targetUid));
      if (!memberSnap.exists()) {
        throw new Error('Team member record not found.');
      }
      const member = memberSnap.data() as TeamMember;
      const nextPermissions =
        role === 'super_admin'
          ? ALL_FEATURE_PERMISSIONS
          : member.role === role && Array.isArray(member.featurePermissions)
            ? member.featurePermissions
            : DEFAULT_ROLE_PERMISSIONS[role];

      const batch = writeBatch(db);
      batch.update(doc(db, 'teamMembers', targetUid), {
        role,
        status,
        featurePermissions: nextPermissions,
        updatedAt: serverTimestamp(),
      });

      if (role !== 'client') {
        batch.set(doc(db, 'staffDirectory', targetUid), {
          uid: targetUid,
          displayName: member.displayName,
          role,
          status,
          specialty: member.specialty || '',
          updatedAt: serverTimestamp(),
        });
      }

      if ((role === 'admin' || role === 'super_admin') && status === 'active') {
        batch.set(doc(db, 'admins', targetUid), {
          uid: targetUid,
          email: member.email,
          level: role,
          grantedAt: serverTimestamp(),
        });
      }

      const actorUid = actor?.uid || auth.currentUser?.uid;
      const actorName = sanitizeString(
        actor?.displayName || auth.currentUser?.displayName || 'Super Admin',
        VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX
      );
      if (actorUid) {
        batch.set(doc(db, 'adminAuditLogs', createSafeId('adm')), {
          action: 'ROLE_STATUS_UPDATED',
          detail: sanitizeString(
            `Updated ${member.displayName} (${member.email}) -> role: ${role}, status: ${status}`,
            VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX
          ),
          actorUid,
          actorName,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (role === 'client') {
        const dirSnap = await getDoc(doc(db, 'staffDirectory', targetUid));
        if (dirSnap.exists()) {
          await deleteDoc(doc(db, 'staffDirectory', targetUid));
        }
      }

      if ((role !== 'admin' && role !== 'super_admin') || status !== 'active') {
        const adminDoc = await getDoc(doc(db, 'admins', targetUid));
        if (adminDoc.exists() && member.email !== BOOTSTRAP_ADMIN_EMAIL) {
          await deleteDoc(doc(db, 'admins', targetUid));
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async updateMemberPermissions(
    targetUid: string,
    featurePermissions: FeaturePermission[],
    actor?: TeamMember
  ): Promise<void> {
    const path = `teamMembers/${targetUid}`;
    try {
      const validSet = new Set<FeaturePermission>(ALL_FEATURE_PERMISSIONS);
      const sanitized = Array.from(
        new Set(featurePermissions.filter((perm) => validSet.has(perm)))
      ).slice(0, 15);
      const memberSnap = await getDoc(doc(db, 'teamMembers', targetUid));
      const member = memberSnap.exists() ? (memberSnap.data() as TeamMember) : null;

      const batch = writeBatch(db);
      batch.update(doc(db, 'teamMembers', targetUid), {
        featurePermissions: sanitized,
        updatedAt: serverTimestamp(),
      });

      const actorUid = actor?.uid || auth.currentUser?.uid;
      const actorName = sanitizeString(
        actor?.displayName || auth.currentUser?.displayName || 'Super Admin',
        VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX
      );
      if (actorUid) {
        batch.set(doc(db, 'adminAuditLogs', createSafeId('adm')), {
          action: 'PERMISSIONS_UPDATED',
          detail: sanitizeString(
            `Assigned ${sanitized.length} feature permission(s) to ${member?.displayName || targetUid} (${member?.email || targetUid})`,
            VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX
          ),
          actorUid,
          actorName,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async deleteTeamMember(
    targetUid: string,
    actor: TeamMember
  ): Promise<void> {
    const path = `teamMembers/${targetUid}`;
    if (targetUid === actor.uid) {
      throw new Error('Super Admin cannot delete their own active account.');
    }
    try {
      const memberSnap = await getDoc(doc(db, 'teamMembers', targetUid));
      if (!memberSnap.exists()) return;
      const member = memberSnap.data() as TeamMember;
      if (member.email === BOOTSTRAP_ADMIN_EMAIL) {
        throw new Error('The primary bootstrap Super Admin account cannot be removed.');
      }

      const [dirSnap, adminSnap] = await Promise.all([
        getDoc(doc(db, 'staffDirectory', targetUid)),
        getDoc(doc(db, 'admins', targetUid)),
      ]);

      const batch = writeBatch(db);
      batch.delete(doc(db, 'teamMembers', targetUid));
      if (dirSnap.exists()) {
        batch.delete(doc(db, 'staffDirectory', targetUid));
      }
      if (adminSnap.exists()) {
        batch.delete(doc(db, 'admins', targetUid));
      }
      batch.set(doc(db, 'adminAuditLogs', createSafeId('adm')), {
        action: 'USER_SEAT_DELETED',
        detail: sanitizeString(
          `Removed seat for ${member.displayName} (${member.email}, role: ${member.role})`,
          VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX
        ),
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public static async createUserInvitation(
    input: {
      displayName: string;
      email: string;
      role: TeamRole;
      initialStatus: 'active' | 'pending';
      featurePermissions: FeaturePermission[];
      designation?: string;
      specialty?: string;
      phone?: string;
    },
    actor: TeamMember
  ): Promise<UserInvitation> {
    const inviteId = `usr_${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const path = `userInvitations/${inviteId}`;
    const trimmedEmail = sanitizeString(input.email, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX);
    const emailLower = trimmedEmail.toLowerCase();
    const validSet = new Set<FeaturePermission>(ALL_FEATURE_PERMISSIONS);
    const sanitizedPerms =
      input.role === 'super_admin'
        ? [...ALL_FEATURE_PERMISSIONS]
        : Array.from(new Set(input.featurePermissions.filter((p) => validSet.has(p)))).slice(0, 15);

    const record: UserInvitation = {
      inviteId,
      displayName: sanitizeString(input.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      email: trimmedEmail,
      emailLower,
      role: input.role,
      initialStatus: input.initialStatus,
      featurePermissions: sanitizedPerms,
      ...(input.designation?.trim()
        ? { designation: sanitizeString(input.designation, VOLUMETRIC_LIMITS.DESIGNATION_MAX) }
        : {}),
      ...(input.specialty?.trim()
        ? { specialty: sanitizeString(input.specialty, VOLUMETRIC_LIMITS.SPECIALTY_MAX) }
        : {}),
      ...(input.phone?.trim()
        ? { phone: sanitizeString(input.phone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX) }
        : {}),
      status: 'pending_claim',
      createdByUid: actor.uid,
      createdByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'userInvitations', inviteId), record);
      batch.set(doc(db, 'adminAuditLogs', createSafeId('adm')), {
        action: 'USER_GENERATED',
        detail: sanitizeString(
          `Generated ${record.role} seat for ${record.displayName} (${record.email}) · ${sanitizedPerms.length} permission(s) · initial: ${record.initialStatus}`,
          VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX
        ),
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return record;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public static async listUserInvitations(): Promise<UserInvitation[]> {
    const path = 'userInvitations';
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as UserInvitation);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async revokeUserInvitation(
    inviteId: string,
    actor: TeamMember
  ): Promise<void> {
    const path = `userInvitations/${inviteId}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'userInvitations', inviteId), {
        status: 'revoked',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'adminAuditLogs', createSafeId('adm')), {
        action: 'USER_INVITE_REVOKED',
        detail: sanitizeString(`Revoked pre-provisioned user invitation ${inviteId}`, VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX),
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async deleteUserInvitation(
    inviteId: string,
    actor: TeamMember
  ): Promise<void> {
    const path = `userInvitations/${inviteId}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'userInvitations', inviteId));
      batch.set(doc(db, 'adminAuditLogs', createSafeId('adm')), {
        action: 'USER_INVITE_DELETED',
        detail: sanitizeString(`Deleted user invitation record ${inviteId}`, VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX),
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public static async listAdminAuditLogs(): Promise<AdminAuditLogEntry[]> {
    const path = 'adminAuditLogs';
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as AdminAuditLogEntry) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async getMemberCV(uid: string): Promise<TeamMemberCV | null> {
    const path = `teamMembers/${uid}/cv/current`;
    try {
      const snap = await resilientGetDoc(doc(db, 'teamMembers', uid, 'cv', 'current'), {
        optional: true,
      });
      return snap && snap.exists() ? (snap.data() as TeamMemberCV) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  public static async saveOwnProfileAndCV(
    uid: string,
    profile: {
      displayName: string;
      phone: string;
      designation: string;
      specialty: string;
      qualifications: string;
      bio: string;
      experienceYears: number;
      cvFileName?: string;
    },
    cvPayload?: { fileName: string; mimeType: string; summaryText: string }
  ): Promise<void> {
    const path = `teamMembers/${uid}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'teamMembers', uid), {
        displayName: sanitizeString(profile.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        phone: sanitizeString(profile.phone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX),
        designation: sanitizeString(profile.designation, VOLUMETRIC_LIMITS.DESIGNATION_MAX),
        specialty: sanitizeString(profile.specialty, VOLUMETRIC_LIMITS.SPECIALTY_MAX),
        qualifications: sanitizeString(profile.qualifications, VOLUMETRIC_LIMITS.QUALIFICATIONS_MAX),
        bio: sanitizeString(profile.bio, VOLUMETRIC_LIMITS.BIO_MAX),
        experienceYears: Math.max(0, Math.min(80, Math.round(profile.experienceYears))),
        ...(profile.cvFileName
          ? { cvFileName: sanitizeString(profile.cvFileName, VOLUMETRIC_LIMITS.CV_FILE_NAME_MAX) }
          : {}),
        updatedAt: serverTimestamp(),
      });

      if (cvPayload) {
        batch.set(doc(db, 'teamMembers', uid, 'cv', 'current'), {
          uid,
          fileName: sanitizeString(cvPayload.fileName, VOLUMETRIC_LIMITS.CV_FILE_NAME_MAX),
          mimeType: sanitizeString(cvPayload.mimeType || 'text/plain', 120),
          summaryText: sanitizeString(cvPayload.summaryText, VOLUMETRIC_LIMITS.CV_SUMMARY_MAX),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async listAssessments(): Promise<ClientAssessment[]> {
    const path = 'assessments';
    try {
      const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ClientAssessment);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async createClientFormInvite(
    params: {
      clientName?: string;
      clientEmail?: string;
      clientPhone?: string;
    },
    actor: TeamMember
  ): Promise<ClientFormInvite> {
    const token = `inv_${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const path = `clientFormInvites/${token}`;
    const expiresAtMs = Date.now() + 10 * 60 * 1000;
    const inviteDoc: ClientFormInvite = {
      token,
      ...(params.clientName?.trim()
        ? { clientName: sanitizeString(params.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX) }
        : {}),
      ...(params.clientEmail?.trim()
        ? { clientEmail: sanitizeString(params.clientEmail, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX) }
        : {}),
      ...(params.clientPhone?.trim()
        ? { clientPhone: sanitizeString(params.clientPhone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX) }
        : {}),
      status: 'active',
      createdByUid: actor.uid,
      createdByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      expiresAtMs,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(expiresAtMs),
    };

    try {
      await setDoc(doc(db, 'clientFormInvites', token), inviteDoc);
      return inviteDoc;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public static async listRecentFormInvites(): Promise<ClientFormInvite[]> {
    const path = 'clientFormInvites';
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ClientFormInvite);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async getClientFormInvite(token: string): Promise<ClientFormInvite | null> {
    const path = `clientFormInvites/${token}`;
    try {
      const snap = await getDoc(doc(db, 'clientFormInvites', token));
      return snap.exists() ? (snap.data() as ClientFormInvite) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  public static async revokeClientFormInvite(token: string): Promise<void> {
    const path = `clientFormInvites/${token}`;
    try {
      await updateDoc(doc(db, 'clientFormInvites', token), {
        status: 'revoked',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async submitClientSelfIntake(
    input: {
      clientName: string;
      clientEmail: string;
      clientPhone: string;
      gender: 'female' | 'male' | 'other';
      birthDate: string;
      anniversaryDate?: string;
      birthTime: string;
      birthPlace: string;
      latitude: number;
      longitude: number;
      altitude?: number;
      timezoneOffset: number;
    },
    drafts: SkillVerificationRecord[],
    actor: TeamMember,
    options?: {
      mediaAttachments?: Omit<AssessmentMediaRecord, 'uploadedAt'>[];
      inviteToken?: string;
    }
  ): Promise<{ id: string; clientName: string; clientEmail: string }> {
    const id = createSafeId('asm');
    const path = `assessments/${id}`;

    const record: ClientAssessment = {
      id,
      clientCode: 'PENDING',
      clientName: sanitizeString(input.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
      clientEmail: sanitizeString(input.clientEmail, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX),
      ...(input.clientPhone.trim()
        ? { clientPhone: sanitizeString(input.clientPhone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX) }
        : {}),
      gender: input.gender,
      birthDate: input.birthDate,
      ...(input.anniversaryDate?.trim() ? { anniversaryDate: input.anniversaryDate.trim().slice(0, 10) } : {}),
      birthTime: input.birthTime,
      birthPlace: sanitizeString(input.birthPlace, VOLUMETRIC_LIMITS.BIRTH_PLACE_MAX),
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      ...(typeof input.altitude === 'number' && Number.isFinite(input.altitude)
        ? { altitude: Math.max(-500, Math.min(9000, Math.round(input.altitude))) }
        : {}),
      timezoneOffset: Number(input.timezoneOffset),
      stage: 'client_submitted',
      paymentStatus: 'pending',
      onboardingVerified: false,
      deliveryStatus: 'not_sent',
      ownerUid: actor.uid,
      ownerName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      assignedCounsellorUid: actor.uid,
      skillsConfirmedCount: 0,
      coreHash: '',
      ...(options?.inviteToken ? { inviteToken: sanitizeString(options.inviteToken, 128) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'assessments', id), record);

      for (const skill of drafts) {
        batch.set(doc(db, 'assessments', id, 'skills', skill.skillId), {
          skillId: skill.skillId,
          status: 'draft',
          structuredData: skill.structuredData,
          verifiedNotes: sanitizeString(skill.verifiedNotes || '', VOLUMETRIC_LIMITS.VERIFIED_NOTES_MAX),
          confirmedByUid: '',
          confirmedByName: '',
          updatedAt: serverTimestamp(),
        });
      }

      for (const media of options?.mediaAttachments || []) {
        if (!media.dataUrl || media.dataUrl.length > 445000) continue;
        batch.set(doc(db, 'assessments', id, 'media', media.mediaId), {
          mediaId: media.mediaId,
          fileName: sanitizeString(media.fileName, 160),
          mimeType: sanitizeString(media.mimeType, 80),
          dataUrl: media.dataUrl,
          uploadedAt: serverTimestamp(),
        });
      }

      if (options?.inviteToken) {
        batch.update(doc(db, 'clientFormInvites', options.inviteToken), {
          status: 'submitted',
          submittedAssessmentId: id,
          submittedByUid: actor.uid,
          submittedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'assessments', id, 'auditLogs', createSafeId('log')), {
        action: options?.inviteToken ? 'INVITE_FORM_SUBMITTED' : 'CLIENT_SELF_REGISTERED',
        detail: `Client ${record.clientName} submitted registration and multi-modal inputs${options?.inviteToken ? ` via 10-min invite (${options.inviteToken})` : ''}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      return { id, clientName: record.clientName, clientEmail: input.clientEmail };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public static async createAssessment(
    input: {
      clientName: string;
      clientEmail?: string;
      clientPhone?: string;
      gender: 'female' | 'male' | 'other';
      birthDate: string;
      anniversaryDate?: string;
      birthTime: string;
      birthPlace: string;
      latitude: number;
      longitude: number;
      altitude?: number;
      timezoneOffset: number;
    },
    actor: TeamMember
  ): Promise<ClientAssessment> {
    const id = createSafeId('asm');
    const codeSuffix = id.slice(-6).toUpperCase();
    const clientCode = `APW-EKS-${new Date().getFullYear()}-${codeSuffix}`.slice(
      0,
      VOLUMETRIC_LIMITS.CLIENT_CODE_MAX
    );

    const record: ClientAssessment = {
      id,
      clientCode,
      clientName: sanitizeString(input.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
      ...(input.clientEmail?.trim()
        ? { clientEmail: sanitizeString(input.clientEmail, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX) }
        : {}),
      ...(input.clientPhone?.trim()
        ? { clientPhone: sanitizeString(input.clientPhone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX) }
        : {}),
      gender: input.gender,
      birthDate: input.birthDate,
      ...(input.anniversaryDate?.trim() ? { anniversaryDate: input.anniversaryDate.trim().slice(0, 10) } : {}),
      birthTime: input.birthTime,
      birthPlace: sanitizeString(input.birthPlace, VOLUMETRIC_LIMITS.BIRTH_PLACE_MAX),
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      ...(typeof input.altitude === 'number' && Number.isFinite(input.altitude)
        ? { altitude: Math.max(-500, Math.min(9000, Math.round(input.altitude))) }
        : {}),
      timezoneOffset: Number(input.timezoneOffset),
      stage: 'onboarding_verified',
      paymentStatus: 'verified',
      onboardingVerified: true,
      deliveryStatus: 'not_sent',
      ownerUid: actor.uid,
      ownerName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      assignedCounsellorUid: actor.uid,
      skillsConfirmedCount: 0,
      coreHash: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const path = `assessments/${id}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'assessments', id), record);
      batch.set(doc(db, 'assessments', id, 'auditLogs', createSafeId('log')), {
        action: 'ASSESSMENT_CREATED',
        detail: `Staff created onboarded dossier ${clientCode} for ${record.clientName}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return record;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public static async verifyOnboardingAndPayment(
    assessmentId: string,
    params: {
      clientName?: string;
      clientCode: string;
      paymentStatus: PaymentStatus;
      paymentRef: string;
      onboardingVerified: boolean;
      assignedCounsellorUid: string;
      anniversaryDate?: string;
      clientPhone?: string;
      clientEmail?: string;
    },
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId), {
        ...(params.clientName?.trim()
          ? { clientName: sanitizeString(params.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX) }
          : {}),
        clientCode: sanitizeString(params.clientCode.toUpperCase(), VOLUMETRIC_LIMITS.CLIENT_CODE_MAX),
        paymentStatus: params.paymentStatus,
        paymentRef: sanitizeString(params.paymentRef, VOLUMETRIC_LIMITS.PAYMENT_REF_MAX),
        onboardingVerified: params.onboardingVerified,
        assignedCounsellorUid: params.assignedCounsellorUid,
        ...(params.anniversaryDate !== undefined ? { anniversaryDate: params.anniversaryDate.trim().slice(0, 10) } : {}),
        ...(params.clientPhone !== undefined
          ? { clientPhone: sanitizeString(params.clientPhone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX) }
          : {}),
        ...(params.clientEmail !== undefined
          ? { clientEmail: sanitizeString(params.clientEmail, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX) }
          : {}),
        stage: params.onboardingVerified ? 'onboarding_verified' : 'client_submitted',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'ONBOARDING_PAYMENT_UPDATED',
        detail: `Client ID ${params.clientCode} · Payment: ${params.paymentStatus} · Verified: ${params.onboardingVerified}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async saveBatchSkillDrafts(
    assessmentId: string,
    drafts: SkillVerificationRecord[],
    actor: TeamMember,
    mediaAttachments?: Omit<AssessmentMediaRecord, 'uploadedAt'>[]
  ): Promise<void> {
    const path = `assessments/${assessmentId}/skills`;
    try {
      const batch = writeBatch(db);
      for (const skill of drafts) {
        batch.set(doc(db, 'assessments', assessmentId, 'skills', skill.skillId), {
          skillId: skill.skillId,
          status: skill.status,
          structuredData: skill.structuredData,
          verifiedNotes: sanitizeString(skill.verifiedNotes || '', VOLUMETRIC_LIMITS.VERIFIED_NOTES_MAX),
          confirmedByUid: '',
          confirmedByName: '',
          updatedAt: serverTimestamp(),
        });
      }
      for (const media of mediaAttachments || []) {
        if (!media.dataUrl || media.dataUrl.length > 445000) continue;
        batch.set(doc(db, 'assessments', assessmentId, 'media', media.mediaId), {
          mediaId: media.mediaId,
          fileName: sanitizeString(media.fileName, 160),
          mimeType: sanitizeString(media.mimeType, 80),
          dataUrl: media.dataUrl,
          uploadedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'assessments', assessmentId), {
        stage: 'skill_verification',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'BATCH_INPUTS_PROCESSED',
        detail: `Processed ${drafts.length} M1–M9 modules into verification drafts`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async getAssessmentMedia(
    assessmentId: string
  ): Promise<Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>> {
    const path = `assessments/${assessmentId}/media`;
    try {
      const snap = await getDocs(query(collection(db, path), limit(10)));
      const map: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>> = {};
      for (const d of snap.docs) {
        const rec = d.data() as AssessmentMediaRecord;
        map[rec.mediaId] = rec;
      }
      return map;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async saveAssessmentMediaItem(
    assessmentId: string,
    media: Omit<AssessmentMediaRecord, 'uploadedAt'>
  ): Promise<void> {
    const path = `assessments/${assessmentId}/media/${media.mediaId}`;
    if (!media.dataUrl || media.dataUrl.length > 445000) return;
    try {
      await setDoc(doc(db, 'assessments', assessmentId, 'media', media.mediaId), {
        mediaId: media.mediaId,
        fileName: sanitizeString(media.fileName, 160),
        mimeType: sanitizeString(media.mimeType, 80),
        dataUrl: media.dataUrl,
        uploadedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async saveCounsellingSessionAndNotes(
    assessmentId: string,
    patch: {
      counsellingSession?: CounsellingSessionInfo;
      counsellingNotes?: string;
      reportNotes?: string;
      deliveryStatus?: DeliveryStatus;
      counsellingCompletedAt?: string;
      clientEmail?: string;
    },
    actor: TeamMember,
    auditDetail: string
  ): Promise<void> {
    const path = `assessments/${assessmentId}`;
    try {
      const batch = writeBatch(db);
      const updateFields: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (patch.counsellingSession !== undefined) {
        updateFields.counsellingSession = patch.counsellingSession;
      }
      if (patch.counsellingNotes !== undefined) {
        updateFields.counsellingNotes = sanitizeString(patch.counsellingNotes, VOLUMETRIC_LIMITS.REPORT_NOTES_MAX);
      }
      if (patch.reportNotes !== undefined) {
        updateFields.reportNotes = sanitizeString(patch.reportNotes, VOLUMETRIC_LIMITS.REPORT_NOTES_MAX);
      }
      if (patch.deliveryStatus !== undefined) {
        updateFields.deliveryStatus = patch.deliveryStatus;
      }
      if (patch.counsellingCompletedAt !== undefined) {
        updateFields.counsellingCompletedAt = patch.counsellingCompletedAt;
      }
      if (patch.clientEmail !== undefined && patch.clientEmail.trim()) {
        updateFields.clientEmail = sanitizeString(patch.clientEmail, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX);
      }

      batch.update(doc(db, 'assessments', assessmentId), updateFields);
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'COUNSELLING_UPDATED',
        detail: sanitizeString(auditDetail, VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX),
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async getSkills(assessmentId: string): Promise<Record<SkillId, SkillVerificationRecord>> {
    const path = `assessments/${assessmentId}/skills`;
    try {
      const snap = await getDocs(query(collection(db, path), limit(10)));
      const map: Partial<Record<SkillId, SkillVerificationRecord>> = {};
      for (const d of snap.docs) {
        const rec = d.data() as SkillVerificationRecord;
        map[rec.skillId] = rec;
      }
      return map as Record<SkillId, SkillVerificationRecord>;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async saveSkillVerification(
    assessmentId: string,
    skill: SkillVerificationRecord,
    confirmedCountAfterSave: number,
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}/skills/${skill.skillId}`;
    try {
      const batch = writeBatch(db);
      const isConfirmed = skill.status === 'confirmed';

      batch.set(doc(db, 'assessments', assessmentId, 'skills', skill.skillId), {
        skillId: skill.skillId,
        status: skill.status,
        structuredData: skill.structuredData,
        verifiedNotes: sanitizeString(skill.verifiedNotes || '', VOLUMETRIC_LIMITS.VERIFIED_NOTES_MAX),
        confirmedByUid: isConfirmed ? actor.uid : '',
        confirmedByName: isConfirmed
          ? sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX)
          : '',
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'assessments', assessmentId), {
        skillsConfirmedCount: confirmedCountAfterSave,
        ...(confirmedCountAfterSave < 4 ? { stage: 'skill_verification' } : {}),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: isConfirmed ? 'SKILL_CONFIRMED' : 'SKILL_DRAFT_SAVED',
        detail: `${skill.skillId.toUpperCase()} module marked ${skill.status}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async getLockedReport(assessmentId: string): Promise<LockedReportDocument | null> {
    const path = `assessments/${assessmentId}/reports/current`;
    try {
      const snap = await resilientGetDoc(
        doc(db, 'assessments', assessmentId, 'reports', 'current'),
        { optional: true }
      );
      return snap && snap.exists() ? (snap.data() as LockedReportDocument) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  public static async saveLockedReport(
    assessmentId: string,
    report: Omit<LockedReportDocument, 'createdAt' | 'updatedAt'>,
    isExistingReport: boolean,
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}/reports/current`;
    try {
      const batch = writeBatch(db);
      const reportRef = doc(db, 'assessments', assessmentId, 'reports', 'current');

      if (isExistingReport) {
        batch.update(reportRef, {
          coreData: report.coreData,
          phrasing: report.phrasing,
          integrityHash: report.integrityHash,
          lockedByUid: actor.uid,
          lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(reportRef, {
          ...report,
          lockedByUid: actor.uid,
          lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'assessments', assessmentId), {
        coreHash: report.integrityHash,
        stage: 'core_locked',
        reportGeneratedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'CORE_LOCKED',
        detail: `Generated & locked deterministic core (${report.coreData.birdCombinationLabel}) hash ${report.integrityHash.slice(0, 12)}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async updateReportPhrasingOnly(
    assessmentId: string,
    phrasing: LockedReportDocument['phrasing'],
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}/reports/current`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId, 'reports', 'current'), {
        phrasing,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'REPORT_PROSE_RECOMPILED',
        detail: 'Re-compiled structured narrative phrasing while preserving locked mathematical core & hash.',
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async saveReportVisualEdits(
    assessmentId: string,
    report: LockedReportDocument,
    visualOverrides: ReportVisualOverrides,
    actor: TeamMember
  ): Promise<LockedReportDocument> {
    const path = `assessments/${assessmentId}/reports/current`;
    const sanitizedOverrides = sanitizeVisualOverrides(visualOverrides);
    const updatedCoreData = {
      ...report.coreData,
      visualOverrides: sanitizedOverrides,
    };

    const approxBytes = new Blob([JSON.stringify(updatedCoreData)]).size;
    if (approxBytes > 880_000) {
      throw new Error(
        'Report visual edits exceed the cloud document size limit (~880 KB). Please remove or compress extra large images and save again.'
      );
    }

    try {
      const batch = writeBatch(db);
      const reportRef = doc(db, 'assessments', assessmentId, 'reports', 'current');
      batch.update(reportRef, {
        coreData: updatedCoreData,
        phrasing: report.phrasing,
        integrityHash: report.integrityHash,
        status: report.status,
        lockedByUid: actor.uid,
        lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'REPORT_VISUAL_EDITS_SAVED',
        detail: `Saved visual report edits (${Object.keys(sanitizedOverrides.inlineTextEdits || {}).length} text, ${Object.keys(sanitizedOverrides.imageOverrides || {}).length} image, ${(sanitizedOverrides.canvasElements || []).length} canvas blocks)`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return {
        ...report,
        coreData: updatedCoreData,
        lockedByUid: actor.uid,
        lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  public static async finalizeReport(
    assessmentId: string,
    phrasing: LockedReportDocument['phrasing'],
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}/reports/current`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId, 'reports', 'current'), {
        phrasing,
        status: 'finalized',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'assessments', assessmentId), {
        stage: 'finalized',
        reportGeneratedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'REPORT_FINALIZED',
        detail: 'Finalized EKASA Global Report and pushed to Client Information & Counselling Portal.',
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async listSkillVersions(): Promise<Partial<Record<SkillId, SkillVersionRecord>>> {
    const path = 'skillDefinitions';
    try {
      const snap = await getDocs(query(collection(db, path), limit(30)));
      const map: Partial<Record<SkillId, SkillVersionRecord>> = {};
      for (const d of snap.docs) {
        const rec = d.data() as SkillVersionRecord;
        map[rec.id] = rec;
      }
      return map;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async saveSkillVersion(
    skillDef: Omit<SkillVersionRecord, 'updatedAt' | 'updatedByUid' | 'updatedByName'>,
    actor: TeamMember
  ): Promise<void> {
    const path = `skillDefinitions/${skillDef.id}`;
    try {
      const payload: Record<string, unknown> = {
        id: skillDef.id,
        title: sanitizeString(skillDef.title, 120),
        methodology: sanitizeString(skillDef.methodology, 200),
        version: sanitizeString(skillDef.version, 32),
        sourceFramework: sanitizeString(skillDef.sourceFramework, 160),
        mandatoryChecks: skillDef.mandatoryChecks.slice(0, 25),
        outputContract: skillDef.outputContract.slice(0, 30),
        markdownRulebook: skillDef.markdownRulebook.slice(0, 25000),
        updatedByUid: actor.uid,
        updatedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        updatedAt: serverTimestamp(),
      };
      if (typeof skillDef.isCustom === 'boolean') payload.isCustom = skillDef.isCustom;
      if (typeof skillDef.weight === 'number') {
        payload.weight = Math.max(5, Math.min(30, Math.round(skillDef.weight)));
      }
      if (skillDef.reportSectionTitle && skillDef.reportSectionTitle.trim()) {
        payload.reportSectionTitle = sanitizeString(skillDef.reportSectionTitle, 120);
      }
      if (Array.isArray(skillDef.customFields) && skillDef.customFields.length > 0) {
        payload.customFields = skillDef.customFields.slice(0, 12);
      }
      await setDoc(doc(db, 'skillDefinitions', skillDef.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async deleteSkillVersion(skillId: string): Promise<void> {
    const path = `skillDefinitions/${skillId}`;
    try {
      await deleteDoc(doc(db, 'skillDefinitions', skillId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public static async listAuditLogs(assessmentId: string): Promise<AuditLogEntry[]> {
    const path = `assessments/${assessmentId}/auditLogs`;
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as AuditLogEntry) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async ensureAndSyncClientStatusLink(
    assessment: ClientAssessment
  ): Promise<string> {
    const token =
      assessment.statusToken && assessment.statusToken.length >= 16
        ? assessment.statusToken
        : `trk_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    const linkPath = `clientStatusLinks/${token}`;
    const meetLabel = assessment.counsellingSession?.scheduledStartIso
      ? new Date(assessment.counsellingSession.scheduledStartIso).toLocaleString([], {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : undefined;

    const payload: Record<string, unknown> = {
      token,
      clientCode: sanitizeString(assessment.clientCode || 'PENDING', VOLUMETRIC_LIMITS.CLIENT_CODE_MAX),
      clientName: sanitizeString(assessment.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
      stage: assessment.stage,
      paymentStatus: assessment.paymentStatus || 'pending',
      onboardingVerified: Boolean(assessment.onboardingVerified),
      deliveryStatus: assessment.deliveryStatus || 'not_sent',
      updatedAt: serverTimestamp(),
      ...(meetLabel ? { meetScheduledLabel: sanitizeString(meetLabel, 120) } : {}),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'clientStatusLinks', token), payload);
      if (assessment.statusToken !== token) {
        batch.update(doc(db, 'assessments', assessment.id), {
          statusToken: token,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return token;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, linkPath);
    }
  }

  public static async getClientStatusLink(token: string): Promise<ClientStatusLink | null> {
    const path = `clientStatusLinks/${token}`;
    try {
      const snap = await getDoc(doc(db, 'clientStatusLinks', token));
      return snap.exists() ? (snap.data() as ClientStatusLink) : null;
    } catch {
      return null;
    }
  }

  public static async deleteAssessmentMediaItem(
    assessmentId: string,
    mediaId: AssessmentMediaId,
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}/media/${mediaId}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'assessments', assessmentId, 'media', mediaId));
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'MEDIA_DELETED',
        detail: `Removed uploaded file slot "${mediaId}" from client dossier`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public static async updateClientBasicDetails(
    assessmentId: string,
    patch: {
      clientName?: string;
      clientEmail?: string;
      clientPhone?: string;
      gender?: 'female' | 'male' | 'other';
      birthDate?: string;
      birthTime?: string;
      birthPlace?: string;
      latitude?: number;
      longitude?: number;
      altitude?: number;
      timezoneOffset?: number;
      anniversaryDate?: string;
      paymentStatus?: PaymentStatus;
      paymentRef?: string;
      onboardingVerified?: boolean;
      assignedCounsellorUid?: string;
      deliveryStatus?: DeliveryStatus;
      counsellingNotes?: string;
      reportNotes?: string;
    },
    actor: TeamMember,
    sourceLabel = 'Assessment Portal'
  ): Promise<void> {
    const path = `assessments/${assessmentId}`;
    try {
      const updateFields: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (patch.clientName !== undefined && patch.clientName.trim()) {
        updateFields.clientName = sanitizeString(patch.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX);
      }
      if (patch.clientEmail !== undefined) {
        updateFields.clientEmail = sanitizeString(patch.clientEmail, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX);
      }
      if (patch.clientPhone !== undefined) {
        updateFields.clientPhone = sanitizeString(patch.clientPhone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX);
      }
      if (patch.gender !== undefined) {
        updateFields.gender = patch.gender;
      }
      if (patch.birthDate !== undefined) {
        const cleanDate = patch.birthDate.trim();
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanDate);
        if (match) {
          const yr = Number(match[1]);
          const mo = Number(match[2]);
          const dy = Number(match[3]);
          const dt = new Date(Date.UTC(yr, mo - 1, dy));
          if (
            yr >= 1800 &&
            yr <= 2100 &&
            dt.getUTCFullYear() === yr &&
            dt.getUTCMonth() === mo - 1 &&
            dt.getUTCDate() === dy
          ) {
            updateFields.birthDate = cleanDate;
          }
        }
      }
      if (patch.birthTime !== undefined) {
        const cleanTime = patch.birthTime.trim().slice(0, 8);
        const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(cleanTime);
        if (tm && Number(tm[1]) <= 23 && Number(tm[2]) <= 59 && (tm[3] === undefined || Number(tm[3]) <= 59)) {
          updateFields.birthTime = cleanTime;
        }
      }
      if (patch.birthPlace !== undefined && patch.birthPlace.trim()) {
        updateFields.birthPlace = sanitizeString(patch.birthPlace, VOLUMETRIC_LIMITS.BIRTH_PLACE_MAX);
      }
      if (patch.latitude !== undefined && Number.isFinite(Number(patch.latitude))) {
        updateFields.latitude = Math.max(-90, Math.min(90, Number(patch.latitude)));
      }
      if (patch.longitude !== undefined && Number.isFinite(Number(patch.longitude))) {
        updateFields.longitude = Math.max(-180, Math.min(180, Number(patch.longitude)));
      }
      if (patch.altitude !== undefined && Number.isFinite(Number(patch.altitude))) {
        updateFields.altitude = Math.max(-500, Math.min(9000, Math.round(Number(patch.altitude))));
      }
      if (patch.timezoneOffset !== undefined && Number.isFinite(Number(patch.timezoneOffset))) {
        updateFields.timezoneOffset = Math.max(-12, Math.min(14, Number(patch.timezoneOffset)));
      }
      if (patch.anniversaryDate !== undefined) {
        updateFields.anniversaryDate = patch.anniversaryDate.trim().slice(0, 10);
      }
      if (patch.paymentStatus !== undefined) {
        updateFields.paymentStatus = patch.paymentStatus;
      }
      if (patch.paymentRef !== undefined) {
        updateFields.paymentRef = sanitizeString(patch.paymentRef, VOLUMETRIC_LIMITS.PAYMENT_REF_MAX);
      }
      if (typeof patch.onboardingVerified === 'boolean') {
        updateFields.onboardingVerified = patch.onboardingVerified;
      }
      if (patch.assignedCounsellorUid !== undefined && patch.assignedCounsellorUid.trim()) {
        updateFields.assignedCounsellorUid = patch.assignedCounsellorUid;
      }
      if (patch.deliveryStatus !== undefined) {
        updateFields.deliveryStatus = patch.deliveryStatus;
      }
      if (patch.counsellingNotes !== undefined) {
        updateFields.counsellingNotes = sanitizeString(patch.counsellingNotes, 4000);
      }
      if (patch.reportNotes !== undefined) {
        updateFields.reportNotes = sanitizeString(patch.reportNotes, 4000);
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId), updateFields);
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'CLIENT_PROFILE_UPDATED',
        detail: `Updated client dossier details from ${sanitizeString(sourceLabel, 60)}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async deleteAssessmentCascade(assessment: ClientAssessment): Promise<void> {
    const path = `assessments/${assessment.id}`;
    try {
      const subcollections = ['media', 'skills', 'reports', 'reportVersions', 'auditLogs'] as const;
      const refsToDelete = [];

      for (const sub of subcollections) {
        const snap = await getDocs(query(collection(db, 'assessments', assessment.id, sub), limit(100)));
        for (const d of snap.docs) {
          refsToDelete.push(d.ref);
        }
      }

      if (assessment.statusToken && assessment.statusToken.length >= 16) {
        refsToDelete.push(doc(db, 'clientStatusLinks', assessment.statusToken, 'finalReport', 'current'));
        refsToDelete.push(doc(db, 'clientStatusLinks', assessment.statusToken));
      }

      refsToDelete.push(doc(db, 'assessments', assessment.id));

      // Commit in batches of <= 400 operations
      for (let i = 0; i < refsToDelete.length; i += 400) {
        const batch = writeBatch(db);
        for (const ref of refsToDelete.slice(i, i + 400)) {
          batch.delete(ref);
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public static async bulkUpdateAssessments(
    assessmentIds: string[],
    patch: {
      assignedCounsellorUid?: string;
      paymentStatus?: PaymentStatus;
      onboardingVerified?: boolean;
      stage?: ClientAssessment['stage'];
      deliveryStatus?: DeliveryStatus;
    },
    actor: TeamMember,
    auditLabel: string
  ): Promise<void> {
    const path = 'assessments';
    if (assessmentIds.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const id of assessmentIds.slice(0, 50)) {
        const fields: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.assignedCounsellorUid) fields.assignedCounsellorUid = patch.assignedCounsellorUid;
        if (patch.paymentStatus) fields.paymentStatus = patch.paymentStatus;
        if (typeof patch.onboardingVerified === 'boolean') fields.onboardingVerified = patch.onboardingVerified;
        if (patch.stage) fields.stage = patch.stage;
        if (patch.deliveryStatus) fields.deliveryStatus = patch.deliveryStatus;

        batch.update(doc(db, 'assessments', id), fields);
        batch.set(doc(db, 'assessments', id, 'auditLogs', createSafeId('log')), {
          action: 'BULK_PIPELINE_ACTION',
          detail: sanitizeString(auditLabel, VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX),
          actorUid: actor.uid,
          actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async listReportVersions(assessmentId: string): Promise<ReportVersionRecord[]> {
    const path = `assessments/${assessmentId}/reportVersions`;
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ReportVersionRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async saveReportVersionSnapshot(
    assessmentId: string,
    report: Pick<LockedReportDocument, 'status' | 'integrityHash' | 'coreData' | 'phrasing'>,
    label: string,
    actor: TeamMember
  ): Promise<ReportVersionRecord> {
    const existingVersions = await this.listReportVersions(assessmentId).catch(() => []);
    const nextNum = existingVersions.reduce((max, v) => Math.max(max, v.versionNumber || 0), 0) + 1;
    const versionId = createSafeId(`rv${nextNum}`);
    const path = `assessments/${assessmentId}/reportVersions/${versionId}`;
    const record: ReportVersionRecord = {
      versionId,
      versionNumber: nextNum,
      label: sanitizeString(label || `Version ${nextNum}`, 120),
      status: report.status,
      integrityHash: report.integrityHash,
      coreData: report.coreData,
      phrasing: report.phrasing,
      lockedByUid: actor.uid,
      lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'assessments', assessmentId, 'reportVersions', versionId), record);
      return { ...record, createdAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public static async restoreReportVersion(
    assessmentId: string,
    version: ReportVersionRecord,
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}/reports/current`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId, 'reports', 'current'), {
        coreData: version.coreData,
        phrasing: version.phrasing,
        integrityHash: version.integrityHash,
        status: version.status,
        lockedByUid: actor.uid,
        lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'REPORT_VERSION_RESTORED',
        detail: `Restored report snapshot v${version.versionNumber} (${version.label})`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async deleteReportVersion(
    assessmentId: string,
    versionId: string
  ): Promise<void> {
    const path = `assessments/${assessmentId}/reportVersions/${versionId}`;
    try {
      await deleteDoc(doc(db, 'assessments', assessmentId, 'reportVersions', versionId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public static async saveAndActivateNewReportVersion(
    assessmentId: string,
    report: Omit<LockedReportDocument, 'createdAt' | 'updatedAt'>,
    label: string,
    existingReport: LockedReportDocument | null,
    actor: TeamMember
  ): Promise<{ versionRecord: ReportVersionRecord; allVersions: ReportVersionRecord[] }> {
    const existingVersions = await this.listReportVersions(assessmentId).catch(() => []);
    let nextNum = existingVersions.reduce((max, v) => Math.max(max, v.versionNumber || 0), 0) + 1;

    // Preserve any existing active report as v1 before adding v2+ so prior editions are never lost
    if (existingReport && existingVersions.length === 0) {
      const v1Id = createSafeId('rv1');
      await setDoc(doc(db, 'assessments', assessmentId, 'reportVersions', v1Id), {
        versionId: v1Id,
        versionNumber: 1,
        label: existingReport.status === 'finalized' ? 'v1 · Prior Finalized Edition' : 'v1 · Initial Report Edition',
        status: existingReport.status,
        integrityHash: existingReport.integrityHash,
        coreData: existingReport.coreData,
        phrasing: existingReport.phrasing,
        lockedByUid: existingReport.lockedByUid || actor.uid,
        lockedByName: sanitizeString(
          existingReport.lockedByName || actor.displayName,
          VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX
        ),
        createdAt: serverTimestamp(),
      });
      nextNum = 2;
    }

    const versionId = createSafeId(`rv${nextNum}`);
    const cleanLabel = sanitizeString(
      label.trim() || (nextNum === 1 ? 'v1 · Initial Report Edition' : `v${nextNum} · Custom Edition`),
      120
    );
    const versionRecord: ReportVersionRecord = {
      versionId,
      versionNumber: nextNum,
      label: cleanLabel,
      status: report.status,
      integrityHash: report.integrityHash,
      coreData: report.coreData,
      phrasing: report.phrasing,
      lockedByUid: actor.uid,
      lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
    };

    const path = `assessments/${assessmentId}/reports/current`;
    try {
      const batch = writeBatch(db);
      const reportRef = doc(db, 'assessments', assessmentId, 'reports', 'current');
      if (existingReport) {
        batch.update(reportRef, {
          coreData: report.coreData,
          phrasing: report.phrasing,
          integrityHash: report.integrityHash,
          status: report.status,
          lockedByUid: actor.uid,
          lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(reportRef, {
          ...report,
          lockedByUid: actor.uid,
          lockedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'assessments', assessmentId, 'reportVersions', versionId), versionRecord);

      batch.update(doc(db, 'assessments', assessmentId), {
        coreHash: report.integrityHash,
        stage: report.status === 'finalized' ? 'finalized' : 'core_locked',
        reportGeneratedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: existingReport ? 'REPORT_NEW_VERSION_ADDED' : 'CORE_LOCKED',
        detail: `Published report v${nextNum} (${cleanLabel}) · ${report.coreData.birdCombinationLabel} · hash ${report.integrityHash.slice(0, 12)}`,
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      const allVersions = await this.listReportVersions(assessmentId).catch(() => [
        { ...versionRecord, createdAt: new Date().toISOString() },
      ]);
      return {
        versionRecord: { ...versionRecord, createdAt: new Date().toISOString() },
        allVersions,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async getReportBrandConfig(): Promise<ReportBrandConfig> {
    const path = 'appSettings/reportBrand';
    try {
      const snap = await getDoc(doc(db, 'appSettings', 'reportBrand'));
      if (!snap.exists()) return DEFAULT_REPORT_BRAND_CONFIG;
      const data = snap.data() as Partial<ReportBrandConfig>;
      return {
        ...DEFAULT_REPORT_BRAND_CONFIG,
        ...data,
        settingId: 'reportBrand',
        testimonials:
          Array.isArray(data.testimonials) && data.testimonials.length > 0
            ? data.testimonials.slice(0, 6)
            : DEFAULT_REPORT_BRAND_CONFIG.testimonials,
        templateConfig: {
          ...(DEFAULT_REPORT_BRAND_CONFIG.templateConfig!),
          ...(data.templateConfig || {}),
        },
      };
    } catch {
      return DEFAULT_REPORT_BRAND_CONFIG;
    }
  }

  public static async saveReportBrandConfig(
    config: ReportBrandConfig,
    actor: TeamMember
  ): Promise<ReportBrandConfig> {
    const path = 'appSettings/reportBrand';
    const baseTpl = DEFAULT_REPORT_BRAND_CONFIG.templateConfig!;
    const rawTpl = config.templateConfig || baseTpl;
    const sanitizedTemplateConfig = {
      showAssessmentDatePlace: Boolean(rawTpl.showAssessmentDatePlace),
      chakraPageMode:
        rawTpl.chakraPageMode === 'always_off' ||
        rawTpl.chakraPageMode === 'always_on' ||
        rawTpl.chakraPageMode === 'auto_when_provided'
          ? rawTpl.chakraPageMode
          : 'auto_when_provided',
      showCoverAndWelcome: rawTpl.showCoverAndWelcome !== false,
      showFoundersPage: rawTpl.showFoundersPage !== false,
      showClientDobAndBirthPlace: rawTpl.showClientDobAndBirthPlace !== false,
      showProfileTagline: rawTpl.showProfileTagline !== false,
      showVisionBlock: rawTpl.showVisionBlock !== false,
      showDisclaimerBlock: rawTpl.showDisclaimerBlock !== false,
      showHandwritingPage: rawTpl.showHandwritingPage !== false,
      showAstrologyAndNumerology: rawTpl.showAstrologyAndNumerology !== false,
      showNotesPage: rawTpl.showNotesPage !== false,
      showBackCover: rawTpl.showBackCover !== false,
      showPageNumbers: rawTpl.showPageNumbers !== false,
      welcomeHeading: sanitizeString(rawTpl.welcomeHeading || baseTpl.welcomeHeading, 120),
      welcomeSubtitle: sanitizeString(rawTpl.welcomeSubtitle || baseTpl.welcomeSubtitle, 180),
      welcomeIntro: sanitizeString(rawTpl.welcomeIntro || baseTpl.welcomeIntro, 1800),
      congratsSubtitle: sanitizeString(rawTpl.congratsSubtitle || baseTpl.congratsSubtitle, 160),
      congratsLead: sanitizeString(rawTpl.congratsLead || baseTpl.congratsLead, 800),
      congratsQuote: sanitizeString(rawTpl.congratsQuote || baseTpl.congratsQuote, 500),
      profileTagline: sanitizeString(rawTpl.profileTagline || baseTpl.profileTagline, 240),
      visionTitle: sanitizeString(rawTpl.visionTitle || baseTpl.visionTitle, 100),
      visionBody: sanitizeString(rawTpl.visionBody || baseTpl.visionBody, 1200),
      disclaimerTitle: sanitizeString(rawTpl.disclaimerTitle || baseTpl.disclaimerTitle, 100),
      disclaimerBody: sanitizeString(rawTpl.disclaimerBody || baseTpl.disclaimerBody, 1000),
      gratitudeTitle: sanitizeString(rawTpl.gratitudeTitle || baseTpl.gratitudeTitle, 120),
      gratitudeBody: sanitizeString(rawTpl.gratitudeBody || baseTpl.gratitudeBody, 1000),
      closingHindiLine: sanitizeString(rawTpl.closingHindiLine || baseTpl.closingHindiLine, 200),
      backCoverQuote: sanitizeString(rawTpl.backCoverQuote || baseTpl.backCoverQuote, 300),
      backCoverAddress: sanitizeString(rawTpl.backCoverAddress || baseTpl.backCoverAddress, 240),
      backCoverWebsite: sanitizeString(rawTpl.backCoverWebsite || baseTpl.backCoverWebsite, 120),
      backCoverEmail: sanitizeString(rawTpl.backCoverEmail || baseTpl.backCoverEmail, 120),
      backCoverPhone: sanitizeString(rawTpl.backCoverPhone || baseTpl.backCoverPhone, 60),
      visualOverrides: sanitizeVisualOverrides(rawTpl.visualOverrides),
    };

    const payload: Record<string, unknown> = {
      settingId: 'reportBrand',
      companyName: sanitizeString(config.companyName || DEFAULT_REPORT_BRAND_CONFIG.companyName, 120),
      reportSubtitle: sanitizeString(config.reportSubtitle || '', 160),
      tagline: sanitizeString(config.tagline || '', 240),
      founderName: sanitizeString(config.founderName || '', 120),
      founderTitle: sanitizeString(config.founderTitle || '', 160),
      founderMessage: sanitizeString(config.founderMessage || '', 2400),
      aboutParagraph: sanitizeString(config.aboutParagraph || '', 2000),
      testimonials: (config.testimonials || []).slice(0, 6).map((t) => ({
        quote: sanitizeString(t.quote || '', 400),
        author: sanitizeString(t.author || '', 80),
        role: sanitizeString(t.role || '', 100),
      })),
      counsellorName: sanitizeString(config.counsellorName || '', 120),
      counsellorTitle: sanitizeString(config.counsellorTitle || '', 160),
      footerContact: sanitizeString(config.footerContact || '', 240),
      templateConfig: sanitizedTemplateConfig,
      updatedByUid: actor.uid,
      updatedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      updatedAt: serverTimestamp(),
    };

    if (config.logoDataUrl && config.logoDataUrl.length <= 248000) {
      payload.logoDataUrl = config.logoDataUrl;
    }
    if (config.counsellorSignatureDataUrl && config.counsellorSignatureDataUrl.length <= 198000) {
      payload.counsellorSignatureDataUrl = config.counsellorSignatureDataUrl;
    }
    const approxBytes = new Blob([JSON.stringify(payload)]).size;
    if (approxBytes > 880_000) {
      throw new Error(
        'Template assets exceed the cloud storage limit (~880 KB). Please remove unused background images or upload smaller images.'
      );
    }
    try {
      await setDoc(doc(db, 'appSettings', 'reportBrand'), payload);
      return {
        ...config,
        settingId: 'reportBrand',
        templateConfig: { ...sanitizedTemplateConfig },
        updatedByUid: actor.uid,
        updatedByName: actor.displayName,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public static async publishClientFinalReport(
    assessment: ClientAssessment,
    report: LockedReportDocument,
    mediaMap: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>,
    enabled: boolean,
    actor: TeamMember
  ): Promise<string> {
    const token = await this.ensureAndSyncClientStatusLink(assessment);
    const linkPath = `clientStatusLinks/${token}`;
    try {
      const batch = writeBatch(db);
      batch.set(
        doc(db, 'clientStatusLinks', token),
        {
          token,
          clientCode: sanitizeString(assessment.clientCode || 'PENDING', VOLUMETRIC_LIMITS.CLIENT_CODE_MAX),
          clientName: sanitizeString(assessment.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
          stage: assessment.stage,
          paymentStatus: assessment.paymentStatus || 'pending',
          onboardingVerified: Boolean(assessment.onboardingVerified),
          deliveryStatus: assessment.deliveryStatus || 'not_sent',
          clientDownloadEnabled: enabled,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      const snapshotRef = doc(db, 'clientStatusLinks', token, 'finalReport', 'current');
      if (enabled) {
        const snapshotPayload: Record<string, unknown> = {
          docId: 'current',
          token,
          clientSummary: {
            id: assessment.id,
            clientCode: assessment.clientCode,
            clientName: assessment.clientName,
            gender: assessment.gender,
            birthDate: assessment.birthDate,
            birthTime: assessment.birthTime,
            birthPlace: assessment.birthPlace,
            ...(assessment.reportGeneratedAt ? { reportGeneratedAt: assessment.reportGeneratedAt } : {}),
          },
          report: {
            reportId: 'current',
            status: report.status,
            integrityHash: report.integrityHash,
            coreData: report.coreData,
            phrasing: report.phrasing,
            lockedByUid: report.lockedByUid,
            lockedByName: report.lockedByName,
          },
          updatedAt: serverTimestamp(),
        };
        let runningBytes = new Blob([JSON.stringify(snapshotPayload)]).size;
        const maxSnapshotBytes = 920_000;
        const attachIfFits = (key: string, dataUrl?: string) => {
          if (!dataUrl || dataUrl.length > 345000) return;
          const nextBytes = runningBytes + dataUrl.length + 64;
          if (nextBytes <= maxSnapshotBytes) {
            snapshotPayload[key] = dataUrl;
            runningBytes = nextBytes;
          }
        };
        attachIfFits('facePhotoDataUrl', mediaMap.face?.dataUrl);
        attachIfFits('handwritingPhotoDataUrl', mediaMap.handwriting?.dataUrl);
        attachIfFits('geniusInsightsPhotoDataUrl', mediaMap.genius_insights?.dataUrl);
        batch.set(snapshotRef, snapshotPayload);
      } else {
        batch.delete(snapshotRef);
      }

      batch.set(doc(db, 'assessments', assessment.id, 'auditLogs', createSafeId('log')), {
        action: enabled ? 'CLIENT_PDF_PUBLISHED' : 'CLIENT_PDF_REVOKED',
        detail: enabled
          ? 'Enabled verified client PDF download on tracking link'
          : 'Revoked client PDF download access from tracking link',
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      return token;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, linkPath);
    }
  }

  public static async getClientFinalReport(
    statusToken: string
  ): Promise<ClientFinalReportSnapshot | null> {
    try {
      const snap = await getDoc(doc(db, 'clientStatusLinks', statusToken, 'finalReport', 'current'));
      return snap.exists() ? (snap.data() as ClientFinalReportSnapshot) : null;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Stage 01: Pre-Onboarding Client Leads Pipeline
  // ---------------------------------------------------------------------------
  public static async listClientLeads(): Promise<ClientLead[]> {
    const path = 'clientLeads';
    try {
      const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ClientLead);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async createClientLead(
    input: {
      fullName: string;
      phone?: string;
      email?: string;
      city?: string;
      source: ClientLeadSource;
      interestPackage?: string;
      nextFollowUpDate?: string;
      notes?: string;
    },
    actor: TeamMember
  ): Promise<ClientLead> {
    const id = createSafeId('lead');
    const path = `clientLeads/${id}`;
    const record: ClientLead = {
      id,
      fullName: sanitizeString(input.fullName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
      ...(input.phone?.trim() ? { phone: sanitizeString(input.phone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX) } : {}),
      ...(input.email?.trim() ? { email: sanitizeString(input.email, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX) } : {}),
      ...(input.city?.trim() ? { city: sanitizeString(input.city, 100) } : {}),
      source: input.source,
      ...(input.interestPackage?.trim() ? { interestPackage: sanitizeString(input.interestPackage, 120) } : {}),
      status: 'new_lead',
      ...(input.nextFollowUpDate?.trim() ? { nextFollowUpDate: input.nextFollowUpDate.trim().slice(0, 10) } : {}),
      ...(input.notes?.trim() ? { notes: sanitizeString(input.notes, 1000) } : {}),
      assignedOwnerUid: actor.uid,
      assignedOwnerName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'clientLeads', id), record);
      return record;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public static async updateClientLead(
    leadId: string,
    patch: {
      fullName?: string;
      phone?: string;
      email?: string;
      city?: string;
      source?: ClientLeadSource;
      interestPackage?: string;
      status?: ClientLeadStatus;
      nextFollowUpDate?: string;
      notes?: string;
      convertedAssessmentId?: string;
    }
  ): Promise<void> {
    const path = `clientLeads/${leadId}`;
    const updates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.fullName !== undefined && patch.fullName.trim()) {
      updates.fullName = sanitizeString(patch.fullName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX);
    }
    if (patch.phone !== undefined) updates.phone = sanitizeString(patch.phone, VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX);
    if (patch.email !== undefined) updates.email = sanitizeString(patch.email, VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX);
    if (patch.city !== undefined) updates.city = sanitizeString(patch.city, 100);
    if (patch.source !== undefined) updates.source = patch.source;
    if (patch.interestPackage !== undefined) updates.interestPackage = sanitizeString(patch.interestPackage, 120);
    if (patch.status !== undefined) updates.status = patch.status;
    if (patch.nextFollowUpDate !== undefined) updates.nextFollowUpDate = patch.nextFollowUpDate.trim().slice(0, 10);
    if (patch.notes !== undefined) updates.notes = sanitizeString(patch.notes, 1000);
    if (patch.convertedAssessmentId !== undefined && patch.convertedAssessmentId.trim()) {
      updates.convertedAssessmentId = sanitizeString(patch.convertedAssessmentId, 128);
    }
    try {
      await updateDoc(doc(db, 'clientLeads', leadId), updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async deleteClientLead(leadId: string): Promise<void> {
    const path = `clientLeads/${leadId}`;
    try {
      await deleteDoc(doc(db, 'clientLeads', leadId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  // ---------------------------------------------------------------------------
  // Stage 06: PR Management & Client Nurture Cadence
  // ---------------------------------------------------------------------------
  public static async updateClientPrNurture(
    assessmentId: string,
    patch: {
      leadSource?: ClientLeadSource;
      prStatus?: PrRelationshipStatus;
      nurtureStep?: NurtureStep;
      nextFollowUpDate?: string;
      lastTouchpointAt?: string;
      testimonialReceived?: boolean;
      referralCount?: number;
      prNotes?: string;
    },
    actor: TeamMember,
    auditDetail: string
  ): Promise<void> {
    const path = `assessments/${assessmentId}`;
    const updates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.leadSource !== undefined) updates.leadSource = patch.leadSource;
    if (patch.prStatus !== undefined) updates.prStatus = patch.prStatus;
    if (patch.nurtureStep !== undefined) updates.nurtureStep = patch.nurtureStep;
    if (patch.nextFollowUpDate !== undefined) updates.nextFollowUpDate = patch.nextFollowUpDate.trim().slice(0, 10);
    if (patch.lastTouchpointAt !== undefined) updates.lastTouchpointAt = patch.lastTouchpointAt.trim().slice(0, 64);
    if (patch.testimonialReceived !== undefined) updates.testimonialReceived = Boolean(patch.testimonialReceived);
    if (patch.referralCount !== undefined) {
      updates.referralCount = Math.max(0, Math.min(500, Math.round(Number(patch.referralCount) || 0)));
    }
    if (patch.prNotes !== undefined) updates.prNotes = sanitizeString(patch.prNotes, 2000);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId), updates);
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'PR_NURTURE_UPDATED',
        detail: sanitizeString(auditDetail, VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX),
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  // ---------------------------------------------------------------------------
  // Per-Report QA Checklist Sign-Off Persistence
  // ---------------------------------------------------------------------------
  public static async saveReportChecklist(
    assessmentId: string,
    checklist: ReportChecklistState,
    actor: TeamMember,
    auditDetail?: string
  ): Promise<ReportChecklistState> {
    const path = `assessments/${assessmentId}`;
    const safeItems: ReportChecklistState['items'] = {};
    for (const [key, entry] of Object.entries(checklist.items || {})) {
      if (!/^[a-z0-9_]{2,64}$/.test(key)) continue;
      safeItems[key] = {
        checked: Boolean(entry.checked),
        ...(entry.checkedByUid ? { checkedByUid: sanitizeString(entry.checkedByUid, 128) } : {}),
        ...(entry.checkedByName ? { checkedByName: sanitizeString(entry.checkedByName, 100) } : {}),
        ...(entry.checkedAtIso ? { checkedAtIso: sanitizeString(entry.checkedAtIso, 40) } : {}),
      };
    }

    const sanitized: ReportChecklistState = {
      items: safeItems,
      qaNotes: sanitizeString(checklist.qaNotes || '', 1500),
      updatedByUid: actor.uid,
      updatedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
      updatedAtIso: new Date().toISOString(),
    };

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId), {
        reportChecklist: sanitized,
        updatedAt: serverTimestamp(),
      });
      if (auditDetail) {
        batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
          action: 'REPORT_CHECKLIST_UPDATED',
          detail: sanitizeString(auditDetail, VOLUMETRIC_LIMITS.AUDIT_DETAIL_MAX),
          actorUid: actor.uid,
          actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return sanitized;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }
}
