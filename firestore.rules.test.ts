/**
 * Payload-First Security Test Cases for AiDigita Support Firestore Rules.
 * Validates the Dirty Dozen invariants before rules deployment.
 */

interface SecurityTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    name: '01. Non-admin cannot self-register in /admins',
    operation: 'create',
    path: '/admins/attacker_1',
    auth: { uid: 'attacker_1', email: 'user@example.com', email_verified: true },
    payload: {
      uid: 'attacker_1',
      email: 'user@example.com',
      role: 'super_admin',
      displayName: 'Attacker',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '02. Unverified admin email cannot read knowledge_base',
    operation: 'get',
    path: '/knowledge_base/kb_1',
    auth: { uid: 'spoof_uid', email: 'amjadmuhd961@gmail.com', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '03. Shadow field injection on conversation create',
    operation: 'create',
    path: '/users/student_1/conversations/conv_1',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    payload: {
      id: 'conv_1',
      ownerId: 'student_1',
      title: 'Help with Ads',
      topic: 'Meta Ads Support',
      status: 'active',
      messageCount: 1,
      lastMessagePreview: 'Hi',
      isVerified: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '04. Cross-tenant conversation create under another userId',
    operation: 'create',
    path: '/users/victim_1/conversations/conv_1',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    payload: {
      id: 'conv_1',
      ownerId: 'student_1',
      title: 'Test',
      topic: 'General',
      status: 'active',
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '05. OwnerId spoofing inside own user path',
    operation: 'create',
    path: '/users/student_1/conversations/conv_2',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    payload: {
      id: 'conv_2',
      ownerId: 'victim_1',
      title: 'Test',
      topic: 'General',
      status: 'active',
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '06. Non-owner PII private doc read',
    operation: 'get',
    path: '/users/victim_1/private/info',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '07. Orphan message creation without parent conversation',
    operation: 'create',
    path: '/users/student_1/conversations/missing_conv/messages/msg_1',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    payload: {
      id: 'msg_1',
      ownerId: 'student_1',
      role: 'user',
      content: 'Hello',
      hasImage: false,
      escalated: false,
      createdAt: 'REQUEST_TIME',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '08. Oversized path variable ID poisoning',
    operation: 'create',
    path: `/users/student_1/conversations/${'a'.repeat(200)}`,
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '09. Unbounded keywords array on knowledge_base',
    operation: 'create',
    path: '/knowledge_base/kb_overflow',
    auth: { uid: 'admin_1', email: 'amjadmuhd961@gmail.com', email_verified: true },
    payload: {
      id: 'kb_overflow',
      title: 'Test KB',
      category: 'Meta Ads',
      sourceType: 'note',
      content: 'Valid content longer than ten characters.',
      keywords: Array.from({ length: 30 }, (_, i) => `kw_${i}`),
      isActive: true,
      authorUid: 'admin_1',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '10. Immutable createdAt tampering on update',
    operation: 'update',
    path: '/users/student_1/conversations/conv_1',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '11. Client timestamp spoofing on create',
    operation: 'create',
    path: '/users/student_1/conversations/conv_3',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    payload: {
      id: 'conv_3',
      ownerId: 'student_1',
      title: 'Spoofed time',
      topic: 'General',
      status: 'active',
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '12. Student cannot modify FAQs',
    operation: 'delete',
    path: '/faqs/faq_1',
    auth: { uid: 'student_1', email: 'student@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
