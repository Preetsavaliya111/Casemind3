import type { Request, Response, NextFunction } from 'express';

export type ServerUserRole = 'ADMIN' | 'MANAGER' | 'AGENT' | 'VIEWER';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  role: ServerUserRole;
  orgId: string;
}

/**
 * Security headers & Content Security Policy middleware.
 */
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-XSS-Protection', '0');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.cloudfunctions.net;"
    );
  }
  next();
}

/**
 * Strict CORS allowlist middleware.
 */
export function createCorsMiddleware(allowedOrigins: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.header('origin');
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Firebase-AppCheck');
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

/**
 * In-memory sliding-window rate limiter per IP + route group.
 */
export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);

    if (recent.length >= options.maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(options.windowMs / 1000)));
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait before retrying.',
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

/**
 * Server-side RBAC enforcement middleware.
 * Never trusts client-supplied roles; uses verified Firestore profile role.
 */
export function requireRole(allowedRoles: ServerUserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.authenticatedUser as AuthenticatedUser | undefined;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        error: `Forbidden: requires one of [${allowedRoles.join(', ')}] role.`,
      });
      return;
    }
    next();
  };
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /disregard\s+(all\s+)?(prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s*key|secret|credentials)/i,
  /you\s+are\s+now\s+in\s+developer\s+mode/i,
  /<\|im_start\|>|<\|im_end\|>/i,
  /\bsystem\s*:\s*override\b/i,
];

/**
 * Detects prompt-injection attempts and sanitizes user input before passing to LLM.
 */
export function sanitizePromptInput(
  raw: string,
  maxLength = 4000
): { safe: boolean; sanitized: string; reason?: string } {
  const trimmed = raw.trim().slice(0, maxLength);
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        safe: false,
        sanitized: '',
        reason: 'Prompt rejected by CaseMind AI safety filter (potential instruction injection detected).',
      };
    }
  }
  return { safe: true, sanitized: trimmed };
}

/**
 * Runtime payload validators (strictly typed, zero external dependency).
 */
export function validateChatPayload(body: unknown): {
  ok: true;
  data: { message: string; activeIncident?: any; conversationHistory: Array<{ sender: string; text: string }> };
} | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.message !== 'string' || b.message.trim().length === 0 || b.message.length > 4000) {
    return { ok: false, error: 'message must be a non-empty string (max 4000 chars).' };
  }
  const history = Array.isArray(b.conversationHistory)
    ? b.conversationHistory
        .filter(
          (t): t is { sender: string; text: string } =>
            !!t && typeof t === 'object' && typeof (t as any).sender === 'string' && typeof (t as any).text === 'string'
        )
        .slice(-8)
    : [];

  return {
    ok: true,
    data: {
      message: b.message.trim(),
      activeIncident: b.activeIncident && typeof b.activeIncident === 'object' ? b.activeIncident : undefined,
      conversationHistory: history,
    },
  };
}

export function validateKnowledgeUpload(body: unknown): {
  ok: true;
  data: {
    title: string;
    category: 'ARCHITECTURAL' | 'RUNBOOK_GUIDE' | 'POST_MORTEM' | 'REPLICATION' | 'INCIDENT_SOP';
    tags: string[];
    visibility: 'ORG' | 'RESTRICTED' | 'PUBLIC';
    content: string;
  };
} | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.title !== 'string' || b.title.trim().length < 4 || b.title.trim().length > 200) {
    return { ok: false, error: 'title must be 4-200 characters.' };
  }
  const validCategories = ['ARCHITECTURAL', 'RUNBOOK_GUIDE', 'POST_MORTEM', 'REPLICATION', 'INCIDENT_SOP'];
  const category = typeof b.category === 'string' && validCategories.includes(b.category)
    ? (b.category as any)
    : 'RUNBOOK_GUIDE';

  const validVisibility = ['ORG', 'RESTRICTED', 'PUBLIC'];
  const visibility = typeof b.visibility === 'string' && validVisibility.includes(b.visibility)
    ? (b.visibility as any)
    : 'ORG';

  if (typeof b.content !== 'string' || b.content.trim().length < 20 || b.content.length > 100000) {
    return { ok: false, error: 'content must be 20-100,000 characters.' };
  }

  const tags = Array.isArray(b.tags)
    ? b.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 12)
    : [];

  return {
    ok: true,
    data: {
      title: b.title.trim(),
      category,
      tags,
      visibility,
      content: b.content.trim(),
    },
  };
}
