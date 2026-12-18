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
  writeBatch,
} from 'firebase/firestore';
import {
  ALL_FEATURE_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  VOLUMETRIC_LIMITS,
  type AssessmentMediaId,
  type AssessmentMediaRecord,
  type AuditLogEntry,
  type ClientAssessment,
  type ClientFormInvite,
  type CounsellingSessionInfo,
  type DeliveryStatus,
  type FeaturePermission,
  type LockedReportDocument,
  type MemberStatus,
  type PaymentStatus,
  type SkillId,
  type SkillVerificationRecord,
  type SkillVersionRecord,
  type StaffDirectoryEntry,
  type StaffRole,
  type TeamMember,
  type TeamMemberCV,
  type TeamRole,
} from '../types/ekasa';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const BOOTSTRAP_ADMIN_EMAIL = 'archpointskill@gmail.com';

function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function createSafeId(prefix: string): string {
  const random = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${prefix}_${Date.now()}_${random}`;
}

export class AssessmentRepository {
  public static async ensureCurrentUserProfile(options?: {
    portalChoice?: 'client' | 'staff';
    requestedStaffRole?: Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>;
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
        featurePermissions: DEFAULT_ROLE_PERMISSIONS[role],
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
    status: MemberStatus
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
    featurePermissions: FeaturePermission[]
  ): Promise<void> {
    const path = `teamMembers/${targetUid}`;
    try {
      const validSet = new Set<FeaturePermission>(ALL_FEATURE_PERMISSIONS);
      const sanitized = Array.from(
        new Set(featurePermissions.filter((perm) => validSet.has(perm)))
      ).slice(0, 15);
      await updateDoc(doc(db, 'teamMembers', targetUid), {
        featurePermissions: sanitized,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async getMemberCV(uid: string): Promise<TeamMemberCV | null> {
    const path = `teamMembers/${uid}/cv/current`;
    try {
      const snap = await getDoc(doc(db, 'teamMembers', uid, 'cv', 'current'));
      return snap.exists() ? (snap.data() as TeamMemberCV) : null;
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
        stage: 'skill_verification',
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
      const snap = await getDoc(doc(db, 'assessments', assessmentId, 'reports', 'current'));
      return snap.exists() ? (snap.data() as LockedReportDocument) : null;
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
      const snap = await getDocs(query(collection(db, path), limit(10)));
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
      await setDoc(doc(db, 'skillDefinitions', skillDef.id), {
        ...skillDef,
        updatedByUid: actor.uid,
        updatedByName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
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
}
