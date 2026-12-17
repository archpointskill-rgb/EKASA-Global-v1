import {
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
  VOLUMETRIC_LIMITS,
  type AssessmentStage,
  type AuditLogEntry,
  type ClientAssessment,
  type LockedReportDocument,
  type MemberStatus,
  type SkillId,
  type SkillVerificationRecord,
  type TeamMember,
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
  public static async ensureCurrentUserProfile(): Promise<TeamMember> {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Authenticated verified Google account required.');
    }

    const memberPath = `teamMembers/${user.uid}`;
    const isBootstrapAdmin = user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;

    try {
      const snap = await getDoc(doc(db, 'teamMembers', user.uid));
      if (snap.exists()) {
        const existing = snap.data() as TeamMember;
        if (isBootstrapAdmin && existing.status !== 'active') {
          await updateDoc(doc(db, 'teamMembers', user.uid), {
            role: 'admin',
            status: 'active',
            updatedAt: serverTimestamp(),
          });
          return { ...existing, role: 'admin', status: 'active' };
        }
        return existing;
      }

      const displayName = sanitizeString(
        user.displayName || user.email.split('@')[0] || 'Practitioner',
        VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX
      );

      if (isBootstrapAdmin) {
        const adminRef = doc(db, 'admins', user.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: user.uid,
            email: user.email,
            grantedAt: serverTimestamp(),
          });
        }
      }

      const newMember: TeamMember = {
        uid: user.uid,
        displayName,
        email: user.email,
        role: isBootstrapAdmin ? 'admin' : 'counsellor',
        status: isBootstrapAdmin ? 'active' : 'pending',
        specialty: isBootstrapAdmin ? 'Practice Principal & Admin' : 'Assessment Counsellor',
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
      const q = query(collection(db, path), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as TeamMember);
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

      const batch = writeBatch(db);
      batch.update(doc(db, 'teamMembers', targetUid), {
        role,
        status,
        updatedAt: serverTimestamp(),
      });

      if (role === 'admin' && status === 'active') {
        batch.set(doc(db, 'admins', targetUid), {
          uid: targetUid,
          email: member.email,
          grantedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (role !== 'admin' || status !== 'active') {
        const adminDoc = await getDoc(doc(db, 'admins', targetUid));
        if (adminDoc.exists() && member.email !== BOOTSTRAP_ADMIN_EMAIL) {
          await deleteDoc(doc(db, 'admins', targetUid));
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public static async listAssessments(member: TeamMember): Promise<ClientAssessment[]> {
    const path = 'assessments';
    try {
      const isLeadOrAdmin = member.role === 'admin' || member.role === 'lead_practitioner';
      const q = isLeadOrAdmin
        ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50))
        : query(
            collection(db, path),
            where('ownerUid', '==', member.uid),
            orderBy('updatedAt', 'desc'),
            limit(50)
          );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ClientAssessment);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public static async createAssessment(
    input: {
      clientName: string;
      gender: 'female' | 'male' | 'other';
      birthDate: string;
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
    const clientCode = `EKS-${new Date().getFullYear()}-${codeSuffix}`.slice(
      0,
      VOLUMETRIC_LIMITS.CLIENT_CODE_MAX
    );

    const record: ClientAssessment = {
      id,
      clientCode,
      clientName: sanitizeString(input.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
      gender: input.gender,
      birthDate: input.birthDate,
      birthTime: input.birthTime,
      birthPlace: sanitizeString(input.birthPlace, VOLUMETRIC_LIMITS.BIRTH_PLACE_MAX),
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      timezoneOffset: Number(input.timezoneOffset),
      stage: 'intake',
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
        detail: `Created dossier ${clientCode} for ${record.clientName}`,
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

  public static async updateAssessmentIntake(
    assessmentId: string,
    updates: {
      clientName: string;
      gender: 'female' | 'male' | 'other';
      birthDate: string;
      birthTime: string;
      birthPlace: string;
      latitude: number;
      longitude: number;
      timezoneOffset: number;
      stage: Extract<AssessmentStage, 'intake' | 'skill_verification'>;
    },
    actor: TeamMember
  ): Promise<void> {
    const path = `assessments/${assessmentId}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'assessments', assessmentId), {
        clientName: sanitizeString(updates.clientName, VOLUMETRIC_LIMITS.CLIENT_NAME_MAX),
        gender: updates.gender,
        birthDate: updates.birthDate,
        birthTime: updates.birthTime,
        birthPlace: sanitizeString(updates.birthPlace, VOLUMETRIC_LIMITS.BIRTH_PLACE_MAX),
        latitude: Number(updates.latitude),
        longitude: Number(updates.longitude),
        timezoneOffset: Number(updates.timezoneOffset),
        stage: updates.stage,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'INTAKE_UPDATED',
        detail: `Updated birth coordinates and moved stage to ${updates.stage}`,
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
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'CORE_LOCKED',
        detail: `Locked deterministic core (${report.coreData.birdCombinationLabel}) hash ${report.integrityHash.slice(0, 12)}`,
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
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'assessments', assessmentId, 'auditLogs', createSafeId('log')), {
        action: 'REPORT_FINALIZED',
        detail: 'Counsellor approved phrased narrative and finalized report.',
        actorUid: actor.uid,
        actorName: sanitizeString(actor.displayName, VOLUMETRIC_LIMITS.DISPLAY_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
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
