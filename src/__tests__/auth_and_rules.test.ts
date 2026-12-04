import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { formatAuthError } from '../lib/firebase';
import { securityHeadersMiddleware } from '../../server/security';

describe('CaseMind Authentication & Firestore Security Rules Verification', () => {
  describe('Auth & Firestore Error Mapping', () => {
    it('maps Firebase Auth error codes to clear user-facing messages', () => {
      expect(formatAuthError({ code: 'auth/operation-not-allowed' })).toContain('not enabled');
      expect(formatAuthError({ code: 'auth/unauthorized-domain' })).toContain('not authorized');
      expect(formatAuthError({ code: 'auth/popup-blocked' })).toContain('popup was blocked');
      expect(formatAuthError({ code: 'auth/popup-closed-by-user' })).toContain('cancelled');
      expect(formatAuthError({ code: 'auth/account-exists-with-different-credential' })).toContain(
        'different sign-in method'
      );
      expect(formatAuthError({ code: 'auth/network-request-failed' })).toContain(
        'internet connection'
      );
      expect(formatAuthError({ code: 'auth/user-disabled' })).toContain('deactivated');
    });

    it('maps Firestore permission-denied distinctly from authentication failures', () => {
      const msg = formatAuthError({ code: 'permission-denied' });
      expect(msg).toContain('Firestore operation');
      expect(msg).toContain('verified');
    });
  });

  describe('COOP Popup Compatibility Header', () => {
    it('sets Cross-Origin-Opener-Policy to same-origin-allow-popups for OAuth popups', () => {
      const headers: Record<string, string> = {};
      const res: any = {
        setHeader: (k: string, v: string) => {
          headers[k] = v;
        },
      };
      securityHeadersMiddleware({} as any, res, () => {});
      expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups');
    });
  });

  describe('Firestore Security Rules Static Invariants', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    it('enforces default-deny at root', () => {
      expect(rules).toContain('match /{document=**}');
      expect(rules).toContain('allow read, write: if false;');
    });

    it('separates isAuthenticated() for self-bootstrap from isSignedIn() email verification for protected data', () => {
      expect(rules).toContain('function isAuthenticated()');
      expect(rules).toContain('request.auth.token.email_verified == true');
      expect(rules).toContain("incoming().role == 'VIEWER'");
      expect(rules).toContain('incoming().email == request.auth.token.email');
      expect(rules).toContain('request.auth.uid == userId');
    });

    it('prevents self-promotion, email/orgId tampering, and audit log mutation', () => {
      expect(rules).toContain('incoming().role == existing().role');
      expect(rules).toContain('incoming().email == existing().email');
      expect(rules).toContain("affectedKeys().hasOnly(['name', 'avatar', 'team', 'lastActiveAt'])");
      expect(rules).toContain('allow update, delete: if false;');
    });

    it('enforces organization isolation on incidents', () => {
      expect(rules).toContain('resource.data.orgId == get(/databases/$(database)/documents/users/$(request.auth.uid)).data.orgId');
    });
  });
});
