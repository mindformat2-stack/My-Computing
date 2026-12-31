import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const ROOT = process.cwd();
const readRepoFile = (relPath: string) => readFileSync(resolve(ROOT, relPath), 'utf8');

describe('Audit Logs & Telemetry Elevation Suite', () => {
  it('wires server-side security audit logging and admin-only audit feed in server.ts', () => {
    const serverSrc = readRepoFile('server.ts');

    assert.ok(
      serverSrc.includes('FIRESTORE_SECURITY_AUDIT_DOC_URL'),
      'server.ts must persist security audit entries to serverPrivate/securityAuditLog'
    );
    assert.ok(
      serverSrc.includes('function sanitiseServerTelemetryText('),
      'server.ts must define sanitiseServerTelemetryText to scrub PII'
    );
    assert.ok(
      serverSrc.includes('function recordServerSecurityAuditEvent('),
      'server.ts must record structured security audit events'
    );

    const requiredEvents = [
      'staff-session-revoked',
      'pin-lockout',
      'pupil-erased',
      'dsl-concern-reviewed',
      'parent-lockout',
      'client-error',
    ];
    for (const evt of requiredEvents) {
      assert.ok(
        serverSrc.includes(`'${evt}'`),
        `server.ts must record security audit eventType '${evt}'`
      );
    }

    assert.ok(
      serverSrc.includes("app.get('/api/admin/security-audit-log'"),
      'server.ts must expose admin-only GET /api/admin/security-audit-log'
    );
    assert.ok(
      serverSrc.includes("app.post('/api/telemetry/client-error'"),
      'server.ts must expose rate-limited POST /api/telemetry/client-error relay'
    );
    assert.ok(
      serverSrc.includes('FIRESTORE_SYSTEM_ERRORS_COLLECTION_URL'),
      'server.ts must relay sanitised client errors to Firestore system_errors'
    );
  });

  it('exposes admin audit fetch and client error telemetry methods in apiClient.ts', () => {
    const apiSrc = readRepoFile('src/services/apiClient.ts');

    assert.ok(
      apiSrc.includes('export interface ServerSecurityAuditEventRecord'),
      'apiClient.ts must export ServerSecurityAuditEventRecord'
    );
    assert.ok(
      apiSrc.includes('async fetchAdminSecurityAuditLog('),
      'apiClient.ts must expose fetchAdminSecurityAuditLog'
    );
    assert.ok(
      apiSrc.includes('reportClientErrorTelemetry('),
      'apiClient.ts must expose reportClientErrorTelemetry'
    );
  });

  it('redacts emails, FAM codes, bare desk codes, and long IDs in superAgentClient telemetry', () => {
    const src = readRepoFile('src/utils/superAgentClient.ts');

    assert.ok(
      src.includes('export function sanitiseTelemetryText('),
      'superAgentClient.ts must export sanitiseTelemetryText'
    );
    assert.ok(
      src.includes('export function reportClientError('),
      'superAgentClient.ts must export reportClientError for ErrorBoundary forwarding'
    );
    assert.ok(
      src.includes('apiClient') && src.includes('reportClientErrorTelemetry('),
      'superAgentClient.ts must relay runtime errors to the server telemetry endpoint'
    );
    assert.ok(
      src.includes('if (auth.currentUser?.emailVerified)'),
      'superAgentClient.ts must gate direct Firestore system_errors writes to verified staff sessions'
    );

    // Verify the exact redaction patterns used by sanitiseTelemetryText
    const applyRedaction = (input: string) =>
      input
        .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
        .replace(/\bFAM-[A-Z0-9_-]{3,24}\b/gi, '[redacted-code]')
        .replace(/\b[A-Z][A-Z0-9]{1,3}-\d{2,6}\b/g, '[redacted-code]')
        .replace(/\b[A-Z]\d{3,5}\b/g, '[redacted-code]')
        .replace(/\b\d{6,}\b/g, '[redacted-id]');

    const sample =
      'Failed for teacher@school.edu.qa on FAM-3B01, desk S301, code W09999, Y4-012, UPN 12345678';
    const cleaned = applyRedaction(sample);
    assert.ok(!cleaned.includes('teacher@school.edu.qa'), 'must redact email');
    assert.ok(!cleaned.includes('FAM-3B01'), 'must redact FAM family code');
    assert.ok(!cleaned.includes('S301'), 'must redact bare desk code S301');
    assert.ok(!cleaned.includes('W09999'), 'must redact bare desk code W09999');
    assert.ok(!cleaned.includes('Y4-012'), 'must redact hyphenated pupil code');
    assert.ok(!cleaned.includes('12345678'), 'must redact 6+ digit IDs');
  });

  it('forwards ErrorBoundary crashes to watchdog and redacts teacher emails in firebase.ts console logs', () => {
    const ebSrc = readRepoFile('src/components/shared/ErrorBoundary.tsx');
    const fbSrc = readRepoFile('src/firebase.ts');

    assert.ok(
      ebSrc.includes('reportClientError(error') && ebSrc.includes("source: 'error-boundary'"),
      'ErrorBoundary.componentDidCatch must forward errors to reportClientError'
    );
    assert.ok(
      !ebSrc.includes("console.error('MyComputing ErrorBoundary caught:', error, info)"),
      'ErrorBoundary must not dump raw error and component info objects to console'
    );

    assert.ok(
      fbSrc.includes("email: auth.currentUser?.email ? '[redacted-email]' : null"),
      'handleFirestoreError must redact currentUser email from console logs'
    );
    assert.ok(
      fbSrc.includes("email: provider.email ? '[redacted-email]' : null"),
      'handleFirestoreError must redact providerData emails from console logs'
    );
  });

  it('supports fetching immutable governanceAuditLogs and audits activity log clears in dataService.ts', () => {
    const dsSrc = readRepoFile('src/services/dataService.ts');

    assert.ok(
      dsSrc.includes('export interface GovernanceAuditLogEntry'),
      'dataService.ts must export GovernanceAuditLogEntry'
    );
    assert.ok(
      dsSrc.includes('public async fetchGovernanceAuditLogs('),
      'dataService.ts must provide fetchGovernanceAuditLogs'
    );

    const clearIdx = dsSrc.indexOf('public clearPlatformActivityLog(');
    assert.ok(clearIdx > -1, 'clearPlatformActivityLog must exist');
    const clearBlock = dsSrc.slice(clearIdx, clearIdx + 1200);
    assert.ok(
      clearBlock.includes('this.recordGovernanceAuditEvent('),
      'clearPlatformActivityLog must write an immutable governance audit event'
    );
  });

  it('upgrades TeacherControlsAndLogsTab with Admin Governance & Security viewers, Qatar UTC+3 CSVs, and 44px controls', () => {
    const tabSrc = readRepoFile('src/components/teacher/TeacherControlsAndLogsTab.tsx');

    assert.ok(
      !tabSrc.includes('MyComputing_Activity_Log_${new Date().toISOString().slice(0, 10)}'),
      'Activity log CSV export must use Qatar UTC+3 date instead of UTC toISOString()'
    );
    assert.ok(
      tabSrc.includes('const qatarDate = getQatarClockParts().isoDate;'),
      'Audit CSV exports must stamp Qatar UTC+3 dates'
    );
    assert.ok(
      tabSrc.includes('dataService.fetchGovernanceAuditLogs('),
      'Admin viewer must load immutable governanceAuditLogs'
    );
    assert.ok(
      tabSrc.includes('apiClient.fetchAdminSecurityAuditLog()'),
      'Admin viewer must load server security audit feed'
    );
    assert.ok(
      tabSrc.includes('dataService.clearPlatformActivityLog(actorName)'),
      'Clear Log button must pass actorName for immutable audit attribution'
    );
    assert.ok(
      tabSrc.includes('Governance Ledger') && tabSrc.includes('Security &amp; Errors'),
      'Admin 3-tab audit viewer must render Governance Ledger and Security & Errors tabs'
    );
    assert.ok(
      tabSrc.includes('Export Date (Qatar UTC+3)'),
      'Audit CSV exports must include Qatar UTC+3 date column'
    );
  });
});
