/**
 * The admin API's answers, as types.
 *
 * Hand-written against `vokve-backend/src/modules/admin/*` rather than
 * generated: there is no schema to generate from (the admin reads are shaped
 * in their services, not in `contracts/`), and a type that drifts is louder
 * than a type that was never there — every field below is read by a page, so
 * a rename in the API surfaces here as a compile error.
 */

export type Platform = 'ios' | 'android';
export type Severity = 'high' | 'medium' | 'low';
export type PermissionState = 'granted' | 'denied' | 'blocked' | 'unavailable' | 'unknown';
export type PermissionKey =
  | 'activityRecognition'
  | 'notifications'
  | 'healthConnectReadSteps'
  | 'healthConnectWriteSteps'
  | 'batteryUnrestricted'
  | 'camera'
  | 'photos';

export interface Trust {
  score: number | null;
  tier: string | null;
}

export interface Page<T> {
  data: T[];
  nextCursor: string | null;
  total?: number;
  offset?: number;
  limit?: number;
}

/**
 * A page of a list that knows how many it has — what `OffsetPager` draws.
 *
 * The three fields are not optional here on purpose: a pager that has to
 * guess the total counts the rows it was handed and says "25 of 25" on
 * every page of a thousand.
 */
export interface Paged<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  nextCursor: string | null;
}

/** Where a second list on the same page is — see `OffsetPager`'s `param`. */
export interface PageWindow {
  total: number;
  limit: number;
  offset: number;
}

// ─── GET /admin/users ──────────────────────────────────────────────────────

export interface UserRow {
  id: string;
  email: string;
  phone: string;
  name: string;
  trust: Trust;
  emailVerified: boolean;
  phoneVerified: boolean;
  deleted: boolean;
  frozen: boolean;
  legalHold: boolean;
  deletionScheduledAt: string | null;
  country: string | null;
  createdAt: string | null;
  installedAt: string | null;
  devices: number;
  platform: Platform | null;
  appVersion: string | null;
  lastSeenAt: string | null;
}

// ─── GET /admin/users/:id ──────────────────────────────────────────────────

export interface PermissionSummary {
  reportedAt: string | null;
  granted: PermissionKey[];
  denied: PermissionKey[];
  blocked: PermissionKey[];
  unavailable: PermissionKey[];
  unknown: PermissionKey[];
}

export interface Install {
  deviceId: string;
  platform: Platform;
  device: {
    brand: string | null;
    manufacturer: string | null;
    model: string | null;
    name: string | null;
    osVersion: string | null;
    isEmulator: boolean | null;
    isTablet: boolean | null;
    totalMemoryMb: number | null;
    carrier: string | null;
    locale: string | null;
    timezone: string | null;
    screen: { w: number; h: number; scale: number } | null;
    hasBiometrics: boolean | null;
  };
  app: {
    version: string | null;
    build: string | null;
    firstVersion: string | null;
    bundleId: string | null;
    /** The over-the-air update it runs (D-111); null for the bundle inside the build. Absent on an older API. */
    otaUpdate?: string | null;
  };
  installedAt: string | null;
  lastActiveAt: string | null;
  revokedAt: string | null;
  signedIn: boolean;
  signedInAt: string | null;
  lastSignedOutAt: string | null;
  logins: number;
  session: {
    live: boolean;
    tokens: number;
    issuedAt: string | null;
    lastRefreshAt: string | null;
    expiresAt: string | null;
  };
  push: { hasToken: boolean; updatedAt: string | null; invalidAt: string | null };
  remindersScheduledAt: string | null;
  integrity: {
    provider: string | null;
    verdict: string | null;
    checkedAt: string | null;
    attested: boolean | null;
    securityLevel: string | null;
    /**
     * The signing key and what vouched for it: Google's key attestation on
     * Android, Apple's App Attest on an iPhone. Null before the phone has
     * attested anything.
     */
    key?: {
      keyId: string;
      provider: 'key_attestation' | 'app_attest';
      /** Why the key was kept unattested; null when it was attested. */
      failure: string | null;
      /** Android only. */
      verifiedBootState: string | null;
      deviceLocked: boolean | null;
      /** iOS only: `production` or `development`. */
      appAttestEnvironment: string | null;
      verifiedAt: string | null;
    } | null;
    /** The latest Play Integrity verdict — Android only. */
    play?: { verdict: string; reasons: string[]; checkedAt: string | null } | null;
  };
  signals: {
    rooted: boolean | null;
    emulator: boolean | null;
    debugBuild: boolean | null;
    hookingFramework: boolean | null;
    mockLocation: boolean | null;
    developerMode: boolean | null;
  };
  permissions: PermissionSummary;
}

export interface UserOverview {
  account: {
    id: string;
    name: string;
    email: string;
    phone: string;
    emailVerifiedAt: string | null;
    phoneVerifiedAt: string | null;
    signedUpAt: string | null;
    profileCompletedAt: string | null;
    gender: string | null;
    dateOfBirth: string | null;
    country: string | null;
    timezone: string | null;
    /** The rest of what the profile edit changes, as stored. */
    avatarUrl?: string | null;
    heightCm?: number | null;
    weightKg?: number | null;
    goal?: string | null;
    activityLevel?: string | null;
    units?: string | null;
    weeklyGoalWorkouts?: number | null;
    trust: Trust;
    flags: { frozen: boolean; legalHold: boolean };
    deletion: { scheduledAt: string | null; purgeAt: string | null; reason: string | null };
    lastExportAt: string | null;
    deletedAt: string | null;
  };
  activity: {
    lastActiveAt: string | null;
    lastScreen: string | null;
    lastScreenAt: string | null;
    firstEventAt: string | null;
    lastEventAt: string | null;
    events: number;
    events7d: number;
    events30d: number;
  };
  wallet: { balance: number; pending: number; lifetimeEarned: number; lastCreditAt: string | null; lastStepSyncAt: string | null };
  orders: { count: number; payable: number; coinsUsed: number; lastAt: string | null };
  counts: { devices: number; activeDevices: number; logins: number; liveSessions: number };
  installs: Install[];
}

// ─── GET /admin/users/:id/logins ───────────────────────────────────────────

export interface LoginRow {
  at: string;
  until: string | null;
  open: boolean;
  deviceId: string;
  platform: Platform;
  model: string | null;
  osVersion: string | null;
  appVersion: string | null;
}

// ─── GET /admin/users/:id/sign-outs · GET /admin/sign-outs (D-146) ─────────

export interface SignOutRow {
  id: string;
  /** When the phone was signed out. */
  at: string;
  reason: string;
  source: 'server' | 'app';
  detail: string | null;
  /** How the session began: password, otp, google, apple, facebook. */
  method: string | null;
  /** When it was signed in (last proved). */
  sessionSince: string | null;
  /** When the server ended it, where that was before the phone found out. */
  endedAt: string | null;
  deviceId: string | null;
  platform: Platform | null;
  model: string | null;
  osVersion: string | null;
  appVersion: string | null;
  otaUpdate: string | null;
}

export interface FleetSignOutRow extends SignOutRow {
  member: { id: string; name: string | null; email: string | null } | null;
}

export interface FleetSignOuts extends Paged<FleetSignOutRow> {
  days: number;
  since: string;
  byReason: { reason: string; count: number; members: number; lastAt: string; chosen: boolean }[];
}

// ─── GET /admin/users/:id/activity ─────────────────────────────────────────

export interface TrailRow {
  id: string;
  name: string;
  screen: string | null;
  at: string;
  receivedAt: string;
  sessionId: string | null;
  props: Record<string, unknown> | null;
  deviceId: string;
  platform: Platform | null;
  appVersion: string | null;
  build: string | null;
}

export interface TrailSummary {
  days: number;
  timezone: string;
  events: number;
  sessions: number;
  firstAt: string | null;
  lastAt: string | null;
  screens: { screen: string; views: number; lastAt: string }[];
  actions: { name: string; count: number; lastAt: string }[];
  byDay: { date: string; events: number; screens: number }[];
}

// ─── GET /admin/activity, /admin/activity/summary, /admin/activity/members ─

/** Local days, inclusive, in the zone the panel reads in. */
export interface FleetTrailWindow {
  from: string;
  to: string;
  days: number;
  timezone: string;
}

/** Who a fleet trail row belongs to — enough to recognise them. */
export interface TrailMember {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  deleted: boolean;
}

export interface FleetTrailSummary {
  window: FleetTrailWindow;
  filter: { screen: string | null; name: string | null; platform: Platform | null };
  events: number;
  screenViews: number;
  members: number;
  sessions: number;
  byDay: { date: string; members: number; events: number }[];
  /** The whole window's screens and events, whatever is picked — the pickers. */
  screens: { screen: string; views: number; members: number }[];
  actions: { name: string; count: number; members: number }[];
}

export interface FleetTrailMemberRow {
  member: TrailMember;
  events: number;
  screenViews: number;
  visits: number;
  firstAt: string | null;
  lastAt: string | null;
}

export interface FleetTrailEvent {
  id: string;
  member: TrailMember;
  name: string;
  screen: string | null;
  at: string;
  receivedAt: string;
  sessionId: string | null;
  props: Record<string, unknown> | null;
  platform: Platform | null;
  appVersion: string | null;
}

// ─── GET /admin/users/:id/permissions ──────────────────────────────────────

export interface PermissionStatus {
  key: PermissionKey;
  state: PermissionState;
  detail?: string;
  since: string;
  checkedAt: string;
}

export interface DevicePermissionRow {
  deviceId: string;
  platform: Platform;
  model: string | null;
  brand: string | null;
  osVersion: string | null;
  appVersion: string | null;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
  revoked: boolean;
  hasPushToken: boolean;
  remindersScheduledAt: string | null;
  permissions: PermissionStatus[];
  history: { key: string; from: string | null; to: string; at: string }[];
  reportedAt: string | null;
}

// ─── GET /admin/users/:id/health ───────────────────────────────────────────

export interface TrackingHealth {
  state?: string;
  wanted?: boolean;
  serviceAlive?: boolean;
  looksDead?: boolean;
  heartbeatAgeMs?: number;
  recoveryCount?: number;
  lastRecoveryReason?: string | null;
  batteryOptimizationEnabled?: boolean;
  aggressiveOem?: boolean;
  manufacturer?: string | null;
}

export interface HealthConnectHealth {
  availability?: string | null;
  canRead?: boolean;
  canWrite?: boolean;
  grantedReadTypes?: string[];
}

export interface SyncHealth {
  status?: 'idle' | 'syncing' | 'failed';
  lastSyncedAt?: string | null;
  queued?: number;
  error?: string | null;
  todaySteps?: number;
}

export interface AppErrorRow {
  fingerprint: string;
  kind: string;
  name: string | null;
  message: string;
  scope: string | null;
  screen: string | null;
  fatal: boolean;
  count: number;
  firstAt: string | null;
  lastAt: string | null;
  appVersion: string | null;
  build: string | null;
  osVersion: string | null;
  deviceId: string;
  context: Record<string, unknown> | null;
  stack: string | null;
}

/** What the phone has queued that is not steps, and how old the queue is. */
export interface OutboxHealth {
  nutrition?: number;
  hydration?: number;
  vitals?: number;
  oldestQueuedAt?: string | null;
}

/** The phone's clock against the server's. */
export interface ClockHealth {
  skewMs?: number;
  timezone?: string | null;
}

/** How reachable the phone has been since its last report. */
export interface NetworkHealth {
  type?: string | null;
  reachable?: boolean | null;
  offlineMs?: number;
  offlineSince?: string | null;
}

/**
 * Whether a push to this install actually landed.
 *
 * `delivered` is null until there is something to answer about: an install
 * that has never been pushed is neither reachable nor unreachable, and
 * drawing it either way would be an invention.
 */
export interface PushHealth {
  reachable: boolean;
  lastAckAt: string | null;
  lastAckType: string | null;
  lastAckState: string | null;
  lastDeliveryMs: number | null;
  delivered: boolean | null;
}

export interface DeviceHealth {
  devices: {
    deviceId: string;
    platform: Platform;
    model: string | null;
    brand: string | null;
    manufacturer: string | null;
    appVersion: string | null;
    lastSeenAt: string | null;
    revoked: boolean;
    signedIn: boolean;
    stepSync: { uploadedAt: string | null; nudgedAt: string | null; remindedAt: string | null };
    push: PushHealth;
    health: {
      at: string | null;
      stale: boolean;
      tracking: TrackingHealth | null;
      healthConnect: HealthConnectHealth | null;
      sync: SyncHealth | null;
      outbox: OutboxHealth | null;
      clock: ClockHealth | null;
      network: NetworkHealth | null;
    } | null;
  }[];
  errors: { total: number; data: AppErrorRow[] };
}

// ─── GET /admin/users/:id/problems ─────────────────────────────────────────

export interface Finding {
  code: string;
  severity: Severity;
  title: string;
  detail: string;
  fix: string;
  deviceId?: string;
  since?: string | null;
  evidence?: Record<string, unknown>;
}

export interface ProblemReport {
  summary: { headline: string | null; high: number; medium: number; low: number; installs: number; signedIn: number };
  findings: Finding[];
}

// ─── GET /admin/health/fleet ───────────────────────────────────────────────

export interface FleetReport {
  days: number;
  installs: {
    total: number;
    signedIn: number;
    reportingSteps: number;
    quiet: number;
    reportingHealth: number;
    healthStale: number;
  };
  problems: { code: string; installs: number }[];
  byManufacturer: { manufacturer: string; installs: number; serviceDead: number; batteryRestricted: number }[];
  byAppVersion: {
    appVersion: string;
    installs: number;
    errorGroups: number;
    fatalGroups: number;
    affectedUsers: number;
    /** Members whose app died on this build — a native crash, an ANR, a kill. */
    crashedUsers: number;
    /** The share that did not crash. Null under a handful of installs. */
    crashFreeShare: number | null;
  }[];
  topErrors: {
    fingerprint: string;
    kind: string;
    name: string | null;
    message: string;
    scope: string | null;
    screen: string | null;
    fatal: boolean;
    occurrences: number;
    users: number;
    appVersions: string[];
    lastAt: string | null;
  }[];
}

// ─── GET /admin/ota (D-131) ────────────────────────────────────────────────

export type OtaPlatform = 'android' | 'ios';
export type OtaReleaseRef = { id: string; message: string | null; createdAt: string; bundleId: string };

export interface OtaFailures {
  failedUpdates: number;
  failedInstallations: number;
  downloads: number;
  patchDownloads: number;
  patchFallbacks: number;
  checkFailures: number | null;
  breakdown: { stage: string; reason: string; events: number }[];
}

export interface OtaReport {
  /** False when the API has no Firebase credential: nothing could be read. */
  configured: boolean;
  /** Why Hot Updater's figures are missing, when reading them failed. */
  problem: string | null;
  channel: string;
  days: number;
  measuredAt: string;
  platforms: {
    platform: OtaPlatform;
    latest: OtaReleaseRef | null;
    installs: number;
    onLatest: number;
    onOlder: number;
    onBuiltIn: number;
    failures: OtaFailures | null;
  }[];
  releases: {
    id: string;
    platform: OtaPlatform;
    bundleId: string;
    message: string | null;
    createdAt: string;
    enabled: boolean;
    forced: boolean;
    rolloutPercent: number;
    commit: string | null;
    latest: boolean;
    downloads: number;
    applies: number;
    failedLaunches: number;
    running: number;
  }[];
  members: {
    total: number;
    behind: number;
    rows: {
      deviceId: string;
      userId: string;
      name: string | null;
      email: string | null;
      platform: OtaPlatform;
      model: string | null;
      appVersion: string | null;
      bundleId: string | null;
      release: OtaReleaseRef | null;
      onLatest: boolean;
      lastSeenAt: string | null;
    }[];
  };
}

// ─── GET /admin/activity/shadow ────────────────────────────────────────────

export interface ShadowReport {
  from: string;
  to: string;
  rate: {
    enabled: boolean;
    unitSteps: number;
    coinsPerUnit: number;
    per1000: number;
    stepCap: number;
    sourceCap: number;
    dailyCap: number;
  };
  totals: {
    users: number;
    days: number;
    steps: number;
    verifiedSteps: number;
    verifiedShare: number;
    verifiedDays: number;
    unverifiedDays: number;
    coins: number;
    coinsPerUserDay: number;
  };
  byDay: {
    localDay: string;
    users: number;
    days: number;
    steps: number;
    verifiedSteps: number;
    verifiedDays: number;
    unverifiedDays: number;
    coins: number;
  }[];
}

// ─── GET /admin/fraud/* ────────────────────────────────────────────────────

export interface FraudQueueRow {
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  trust: Trust;
  frozen: boolean;
  flags: { hard: number; soft: number; info: number; open: number };
  kinds: string[];
  days: string[];
  devices: string[];
  lastFlagAt: string | null;
  heldCoins: number;
  holds: number;
  steps: number;
  verifiedSteps: number;
  activeDays: number;
}

export interface FraudQueue extends Paged<FraudQueueRow> {
  days: number;
}

export interface FraudFlag {
  id: string;
  localDay: string;
  layer: string;
  kind: string;
  severity: 'hard' | 'soft' | 'info';
  status: 'open' | 'confirmed' | 'dismissed';
  deviceId: string | null;
  details: Record<string, unknown> | null;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
}

export interface FraudDayDevice {
  deviceId: string;
  phone?: unknown;
  candidate?: number;
  source?: string;
  verified?: boolean;
  verifiedSteps?: number;
  plausibility?: number;
  layers?: Record<string, number | null>;
  hard?: string[];
  flags?: string[];
  proof?: Record<string, unknown>;
  counting?: Record<string, unknown> | null;
}

export interface FraudDay {
  localDay: string;
  steps: number;
  verifiedSteps: number;
  pedometerSteps: number;
  verified: boolean;
  plausibility: number | null;
  layers: Record<string, number | null> | null;
  flags: string[];
  hardRejects: string[];
  deviceCount: number;
  devices: FraudDayDevice[];
}

export interface FraudCase {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    trust: Trust;
    frozen: boolean;
    signedUpAt: string | null;
  };
  flags: FraudFlag[];
  days: FraudDay[];
  holds: {
    id: string;
    amount: number;
    status: 'held' | 'released' | 'voided';
    reason: string | null;
    localDay: string | null;
    releaseAfter: string | null;
    createdAt: string | null;
  }[];
  attestations: {
    deviceId: string;
    provider: string;
    verdict: string;
    details: Record<string, unknown> | null;
    checkedAt: string | null;
  }[];
}

export interface VerdictResult {
  flag: { id: string; kind: string; localDay: string; severity: string; status: string };
  voided: { id: string; amount: number }[];
  trust: { score: number; tier: string; previousTier: string } | null;
}

export interface RescoreResult {
  localDay: string;
  before: { verified: boolean | null; verifiedSteps: number | null; plausibility: number | null };
  after: {
    verified: boolean | null;
    verifiedSteps: number | null;
    plausibility: number | null;
    hardRejects: string[];
    flags: string[];
  };
}

// ─── GET /admin/releases, PUT /admin/app/update-policy ─────────────────────

export interface ReleaseRow {
  id: string;
  platform: Platform;
  version: string;
  build: string;
  status: 'current' | 'supported' | 'deprecated' | 'blocked';
  notes: string | null;
  minOs: string | null;
  releasedAt: string | null;
  refused: boolean;
}

export interface UpdatePolicy {
  nudgeOnNewer: boolean;
  remindAfterHours: number;
  hardTitle: string;
  hardMessage: string;
  softTitle: string;
  softMessage: string;
  actionLabel: string;
  laterLabel: string;
}

export interface ReleasesResponse extends Paged<ReleaseRow> {
  minVersion: Record<Platform, string>;
  storeUrl: Record<Platform, string> | Record<string, string>;
  nudgeOnNewer: boolean;
  /** What each store is serving, whichever page of the list this is. */
  current: Record<Platform, { version: string; build: string } | null>;
  /** Of every build there is, whatever this page is showing. */
  totals: {
    releases: number;
    current: number;
    supported: number;
    deprecated: number;
    blocked: number;
    /** Builds the version gate would refuse today — every request answers 426. */
    refused: number;
  };
}

export interface UpdatePolicyResult {
  minVersion: Record<Platform, string>;
  update: UpdatePolicy;
}

// ─── GET/PUT /admin/app-icon, POST/DELETE /admin/app-icon/schedule ─────────

export type AppIconKind = 'base' | 'festive';

export interface AppIconEntry {
  key: string;
  kind: AppIconKind;
  label: string;
  retired: boolean;
}

export interface AppIconWindow {
  id: string;
  icon: string;
  startsAt: string;
  endsAt: string;
  note: string | null;
  state: 'closed' | 'live' | 'upcoming';
}

export interface AppIconSettings {
  catalog: AppIconEntry[];
  defaultIcon: string;
  /** The everyday icon. */
  base: string;
  /** A festive icon switched on by hand; wins over the schedule. */
  festive: string | null;
  schedule: AppIconWindow[];
  /** What a phone with festive icons on is told right now. */
  live: { icon: string; festive: string | null; source: 'manual' | 'schedule' | 'base'; until: string | null };
  /** The icon each install last reported, over devices seen in `activeDays`. */
  devices: { icon: string | null; platform: Platform; devices: number }[];
  activeDays: number;
  updatedBy: string | null;
  updatedAt: string | null;
}

// ─── GET /admin/analytics/overview ─────────────────────────────────────────

export interface Point {
  date: string;
  [key: string]: string | number;
}

export interface AnalyticsOverview {
  window: { days: number; from: string; to: string; timezone: string; generatedAt: string };
  members: {
    total: number;
    live: number;
    new: number;
    newPrevious: number;
    emailVerified: number;
    phoneVerified: number;
    profileCompleted: number;
    frozen: number;
    deletionScheduled: number;
    deleted: number;
    byTrustTier: { tier: string; members: number }[];
    byCountry: { country: string; members: number }[];
    signupsByDay: Point[];
  };
  installs: {
    total: number;
    active: number;
    signedIn: number;
    new: number;
    pushable: number;
    reportingSteps: number;
    byPlatform: { platform: string; installs: number; signedIn: number }[];
    byAppVersion: { appVersion: string; installs: number }[];
  };
  engagement: {
    dau: number;
    wau: number;
    mau: number;
    stickiness: number;
    events: number;
    sessions: number;
    screenViews: number;
    trailMembers: number;
    byDay: Point[];
    topScreens: { screen: string; views: number; members: number }[];
    topActions: { name: string; count: number; members: number }[];
  };
  activity: {
    days: number;
    members: number;
    steps: number;
    verifiedSteps: number;
    verifiedShare: number;
    verifiedDays: number;
    unverifiedDays: number;
    avgStepsPerMemberDay: number;
    distanceKm: number;
    activeMinutes: number;
    workouts: number;
    byDay: Point[];
  };
  economy: {
    coins: {
      earned: number;
      spent: number;
      bySource: { source: string; coins: number; rows: number }[];
      byDay: Point[];
      balance: number;
      pending: number;
      held: number;
      lifetimeEarned: number;
    };
    orders: {
      count: number;
      revenue: number;
      coinsUsed: number;
      aov: number;
      byStatus: { status: string; orders: number; revenue: number }[];
      byDay: Point[];
    };
  };
  integrity: {
    raised: number;
    open: number;
    confirmed: number;
    dismissed: number;
    hard: number;
    soft: number;
    members: number;
    byKind: { kind: string; flags: number; members: number }[];
  };
}

export interface SignupRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string | null;
  trust: Trust;
  signedUpAt: string | null;
}

// ─── GET/PUT /admin/config/steps ───────────────────────────────────────────

/** One key an operator has moved away from the code's default. */
export interface ConfigOverride {
  path: string;
  value: unknown;
  default: unknown;
}

export interface StepsConfigView {
  /** What the server is using right now, for the keys this surface owns. */
  effective: Record<string, unknown>;
  /** The same keys as the code ships them. */
  defaults: Record<string, unknown>;
  overrides: ConfigOverride[];
  updatedBy: string | null;
  updatedAt: string | null;
}

// ─── GET/PUT /admin/users/:id/config ───────────────────────────────────────

export interface NotificationPreferences {
  categories: Record<string, boolean>;
  quietHours: { enabled: boolean; start: string; end: string };
  sms: boolean;
  email: boolean;
  /** Whether the member has ever moved one of these away from the default. */
  changed: boolean;
}

export interface MemberInstallConfig {
  deviceId: string;
  platform: Platform;
  label: string;
  appVersion: string | null;
  revoked: boolean;
  signedIn: boolean;
  lastSeenAt: string | null;
  stepSync: {
    uploadedAt: string | null;
    nudgedAt: string | null;
    remindedAt: string | null;
    quietHours: number | null;
    dueForNudge: boolean;
  };
  push: {
    hasToken: boolean;
    invalidAt: string | null;
    notifications: PermissionState | null;
    canShow: boolean;
  };
  permissions: {
    activityRecognition: PermissionState | null;
    notifications: PermissionState | null;
    healthConnectReadSteps: PermissionState | null;
    batteryUnrestricted: PermissionState | null;
  };
}

export interface MemberConfig {
  account: {
    id: string;
    name: string;
    email: string;
    phone: string;
    timezone: string;
    localDay: string;
    trust: Trust;
    frozen: boolean;
    activityLevel: string | null;
  };
  steps: {
    goal: {
      current: number;
      setAt: string | null;
      recommended: number | null;
      basedOn: string | null;
      min: number;
      max: number;
      increment: number;
    };
    ceiling: { tier: string; dailySteps: number; holdHours: number | null; trustShadow: boolean };
    coins: { enabled: boolean; per1000: number; sourceCap: number; dailyCap: number };
    upload: {
      maxAgeDays: number;
      nudge: {
        enabled: boolean;
        silentAfterHours: number;
        cooldownHours: number;
        remindAfterHours: number;
        giveUpAfterDays: number;
        batch: number;
      };
      lastUploadAt: string | null;
    };
    installs: MemberInstallConfig[];
    signedIn: number;
  };
  notifications: {
    preferences: NotificationPreferences;
    quiet: { now: boolean; endsInMinutes: number };
    reachable: { installs: number; withToken: number; canShow: number; pushConfigured: boolean };
    feed: { total: number; unread: number; lastAt: string | null };
  };
}

export type NotificationTopic =
  | 'steps'
  | 'workout'
  | 'streak'
  | 'hydration'
  | 'coins'
  | 'challenge'
  | 'reward'
  | 'health'
  | 'system';

export interface MemberNotification {
  id: string;
  topic: NotificationTopic;
  title: string;
  message: string;
  read: boolean;
  readAt: string | null;
  createdAt: string | null;
  pushedAt: string | null;
  pushDeferredUntil: string | null;
  dedupeKey: string | null;
}

export interface NotifyResult {
  id: string | null;
  status: 'created' | 'duplicate' | 'suppressed';
  push: 'sent' | 'deferred' | 'no_provider' | 'category_off' | 'no_device' | 'not_permitted' | 'skipped' | 'local';
}

export interface NudgeResult {
  at: string;
  pushed: number;
  results: { deviceId: string; label: string; outcome: 'pushed' | 'no_token' | 'signed_out' | 'refused' | 'no_provider' }[];
  reminded: 'created' | 'duplicate' | 'suppressed' | 'not_sent';
}

// ─── GET /admin/users/:id/steps ────────────────────────────────────────────

/**
 * One source behind a day's steps (D-51): an app that wrote to Health
 * Connect, or `phone` — the handset's own counter, which has no package name.
 *
 * `steps` is what the source wrote; `answered` marks the one the day's own
 * figure came from. The rest of a day's sources were seen and not taken, and
 * that is the distinction support's "my steps are missing" usually turns on.
 */
export interface StepSource {
  /** `phone`, or the app's package name. */
  key: string;
  appName: string;
  /** `self` for the phone's counter, else what the tracker called it. */
  kind: string;
  isWearable: boolean;
  isPlatform: boolean;
  steps: number;
  /** Of that, what the rules let count; null when the tracker could not split it. */
  countable: number | null;
  manualSteps: number | null;
  /** `phone`, or `used` / `lower` / `not_counted` / `unverified` / `blocked` / `not_computed`. */
  status: string;
  /** The day's own figure came from this source. */
  answered: boolean;
  /** Shown to the member and never verified — displayed, never paid. */
  shown: boolean;
  deviceIds: string[];
}

/** What one phone saw of a day, and which app answered on it. */
export interface StepDayDevice {
  deviceId: string;
  name: string;
  source: string | null;
  candidate: number;
  verified: boolean;
  verifiedSteps: number;
  plausibility: number | null;
  /** The Health Connect source that answered for this phone, by package name. */
  winner: string | null;
  shownSteps: number | null;
  shownApp: string | null;
  /** Whether Health Connect was read at all, and why not when it was not. */
  sourcesStatus: string | null;
  sources: {
    packageName: string;
    appName: string;
    kind: string;
    isWearable: boolean;
    steps: number;
    countable: number | null;
    manualSteps: number | null;
    status: string;
  }[];
}

export interface StepDay {
  localDay: string;
  steps: number;
  verifiedSteps: number;
  pedometerSteps: number | null;
  distanceKm: number;
  activeMinutes: number;
  calories: number;
  workouts: number;
  /** `device` or `health_connect`: whether the phone's own counter answered. */
  source: string | null;
  /** The app or counter the day's figure came from; null on a day never scored. */
  sourceApp: StepSource | null;
  /** Every source any phone saw that day, the answering one first. */
  sources: StepSource[];
  /** Several phones' minutes added up to the day, so their own counters are its source. */
  phonesAdded: boolean;
  bestDeviceId: string | null;
  verified: boolean;
  plausibility: number | null;
  layers: Record<string, number | null> | null;
  flags: string[];
  hardRejects: string[];
  deviceCount: number;
  stepsCredited: number;
  goalHit: boolean;
  scoredAt: string | null;
  devices: StepDayDevice[];
}

/** One source across the whole window: what it answered for, and what it only wrote. */
export interface StepSourceTotal {
  key: string;
  appName: string;
  kind: string;
  isWearable: boolean;
  isPlatform: boolean;
  /** The days' figures this source answered for. */
  steps: number;
  verifiedSteps: number;
  /** Everything it wrote, the days it was not believed included. */
  wrote: number;
  days: number;
  daysAnswered: number;
  lastDay: string | null;
  lastStatus: string;
}

/** The newest day with steps, and where it came from. */
export interface LastSteps {
  localDay: string;
  steps: number;
  verifiedSteps: number;
  verified: boolean;
  source: string | null;
  app: StepSource | null;
  phonesAdded: boolean;
  deviceId: string | null;
  deviceName: string | null;
  scoredAt: string | null;
  /** When the phone last sent that day, which is not when it was walked. */
  syncedAt: string | null;
  appVersion: string | null;
}

export interface MemberSteps {
  window: { from: string; to: string; days: number; timezone: string };
  goal: number;
  totals: {
    steps: number;
    verifiedSteps: number;
    verifiedShare: number;
    distanceKm: number;
    activeMinutes: number;
    calories: number;
    workouts: number;
    verifiedDays: number;
    unverifiedDays: number;
    goalDays: number;
    bestDay: { localDay: string; steps: number } | null;
    averageSteps: number;
  };
  streak: { current: number; longest: number } | null;
  /** Which source the window's steps came from, most steps first. */
  bySource: StepSourceTotal[];
  last: LastSteps | null;
  byDay: StepDay[];
  data: StepDay[];
}

// ─── GET /admin/users/:id/wallet and /ledger ───────────────────────────────

export interface MemberWallet {
  balance: {
    coins: number;
    pending: number;
    lifetimeEarned: number;
    lastCreditAt: string | null;
    /** The newest accepted step snapshot. The expiry window runs from here (RULES E9). */
    lastStepSyncAt: string | null;
    expiresAt: string | null;
    expiryWindowDays: number;
  };
  totals: { earned: number; spent: number; rows: number; held: number; heldCount: number };
  bySource: { source: string; earned: number; spent: number; rows: number; lastAt: string | null }[];
  holds: {
    id: string;
    amount: number;
    source: string;
    title: string;
    status: 'held' | 'released' | 'voided';
    reason: string | null;
    localDay: string | null;
    releaseAfter: string | null;
    createdAt: string | null;
  }[];
  dailyCaps: {
    localDay: string;
    earned: number;
    capped: number;
    workouts: number;
    bySource: Record<string, number>;
  }[];
  rate: { dailyCap: number; sourceCaps: Record<string, number>; stepsEnabled: boolean };
}

export interface LedgerRow {
  id: string;
  amount: number;
  source: string;
  title: string;
  referenceType: string;
  referenceId: string;
  /**
   * The day, or run of days, the coins are *for* — null for a row that is
   * not about a day. `createdAt` is when the wallet moved, and the two are
   * days apart whenever a phone or a watch reported late, which is how four
   * challenge rows for four different days come to land inside two minutes.
   */
  earnedFor: { start: string; end: string; label: string } | null;
  actor: string;
  holdId: string | null;
  deviceId: string | null;
  appVersion: string | null;
  createdAt: string | null;
}

// ─── GET /admin/users/:id/achievements ─────────────────────────────────────

export interface Badge {
  id: string;
  label: string;
  title: string;
  metric: string;
  value: number;
  rule: string | null;
  threshold: number | null;
  rewardCoins: number;
  rewardEnabled: boolean;
  unlocked: boolean;
  unlockedAt: string | null;
  via: string | null;
}

export interface MemberAchievements {
  summary: {
    unlocked: number;
    total: number;
    rewardsEnabled: boolean;
    coinsWaiting: number;
    challengesCompleted: number;
    challengeCoinsPaid: number;
  };
  /** A page of the shelf: how many the filters match, and where it starts. */
  total: number;
  limit: number;
  offset: number;
  badges: Badge[];
  /** Every badge they do not hold, for the grant-by-hand form. */
  locked: AchievementPickerRow[];
  /** And a page of the periods they finished — `challengeOffset`. */
  challengePage: PageWindow;
  challenges: {
    id: string;
    challengeId: string;
    title: string;
    cadence: string;
    period: { from: string; to: string };
    progress: number;
    goal: number;
    rewardCoins: number;
    granted: number;
    status: 'paid' | 'capped' | 'unpaid';
    ledgerId: string | null;
    completedAt: string | null;
  }[];
}

// ─── GET /admin/users/:id/orders and /admin/orders/:id ─────────────────────

export type OrderStatus =
  | 'pending_payment'
  | 'placed'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface OrderRow {
  id: string;
  number: string;
  status: OrderStatus;
  paidWith: PaidWith;
  inCoins: InCoins | null;
  items: number;
  firstItem: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  payable: number;
  coinsUsed: number;
  coinsValue: number;
  payment: { method: string | null; status: string | null; paidAt: string | null; refundedAt: string | null };
  placedAt: string | null;
  trackingRef: string | null;
  city: string | null;
}

export interface MemberOrders {
  totals: { orders: number; payable: number; coinsUsed: number; cancelled: number };
  data: OrderRow[];
  nextCursor: string | null;
}

export interface OrderDetail {
  id: string;
  number: string;
  status: OrderStatus;
  /** What this order may be shown in: a coins order has no money side. */
  paidWith: PaidWith;
  member: { id: string; name: string; email: string | null; phone: string | null };
  money: {
    currency: string;
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    payable: number;
    coinsUsed: number;
    coinsValue: number;
  };
  coupon: { code?: string; title?: string; discount?: number } | null;
  /** The coin figures of a coins-only order: these *are* the price. */
  inCoins: InCoins | null;
  payment: {
    provider: string | null;
    method: string | null;
    status: string | null;
    amount: number;
    providerOrderId: string | null;
    providerPaymentId: string | null;
    paidAt: string | null;
    expiresAt: string | null;
    refundedAt: string | null;
  };
  items: {
    itemId: string;
    title: string;
    emoji: string | null;
    image: string | null;
    quantity: number;
    size: string | null;
    color: string | null;
    price: number;
    mrp: number | null;
    coinPrice: number;
    coinsUsed: number;
    coinsValue: number;
    moneyPaid: number;
  }[];
  address: Record<string, unknown> | null;
  delivery: Record<string, unknown> | null;
  estimatedDelivery: { from?: string; to?: string } | null;
  trackingRef: string | null;
  notes: string | null;
  events: { from: string | null; to: string; actor: string; at: string | null }[];
  ledger: { paidWithCoins: string | null; refunded: string | null };
  placedAt: string | null;
  createdAt: string | null;
}

// ─── Status, adjustments and the receipt ───────────────────────────────────

/** `PUT /admin/users/:id/profile` — which fields moved, and the profile after. */
export interface ProfileResult {
  changed: string[];
  profile: {
    name: string;
    email: string;
    phone: string | null;
    emailVerifiedAt: string | null;
    phoneVerifiedAt: string | null;
  };
}

export interface MemberStatus {
  frozen: boolean;
  legalHold: boolean;
  deletion: { scheduledAt: string | null; purgeAt: string | null; reason: string | null };
}

/** `GET /admin/notifications/consent` — what the base has agreed to hear. */
export interface NotificationConsent {
  members: number;
  /** Accounts with no preferences row at all: on every default by omission. */
  noRow: number;
  quietHours: { on: number; off: number };
  channels: { sms: { on: number; off: number }; email: { on: number; off: number } };
  switches: {
    key: string;
    defaultOn: boolean;
    on: number;
    off: number;
    /** Members who moved it away from the value they were created with. */
    chosen: number;
    /** The topics sent on it. Empty means only a caller naming it. */
    governs: string[];
  }[];
}

/** `POST /admin/users/:id/verify-contact` — a detail proven by hand. */
export interface VerifyContactResult {
  channel: 'phone' | 'email';
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  /** Both proven is what unlocks redeeming, payouts and addresses. */
  canRedeem: boolean;
  told: { status: string; push: string };
}

export interface AdjustResult {
  direction: 'credit' | 'clawback';
  amount: number;
  ledgerId: string | null;
  balance: number;
}

export interface AuditRow {
  id: string;
  action: string;
  actorType: string;
  actorId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: string | null;
}

// ─── How an order was paid for (RULES R11) ─────────────────────────────────

/** `coins` is an order with no money side at all — never show it rupees. */
export type PaidWith = 'coins' | 'money' | 'mixed';

/** The coin figures of a coins-only order: these *are* the price. */
export interface InCoins {
  goods: number;
  discount: number;
  shipping: number;
  total: number;
}

// ─── GET /admin/orders ─────────────────────────────────────────────────────

export interface OrderQueueRow {
  id: string;
  number: string;
  status: OrderStatus;
  member: { id: string; name: string; email: string | null; phone: string | null };
  items: number;
  firstItem: string | null;
  total: number;
  payable: number;
  coinsUsed: number;
  coinsValue: number;
  inCoins: InCoins | null;
  payment: { method: string | null; status: string | null; paidAt: string | null };
  trackingRef: string | null;
  city: string | null;
  placedAt: string | null;
}

export interface OrderQueue {
  total: number;
  offset: number;
  limit: number;
  totals: { orders: number; payable: number; coinsUsed: number };
  byStatus: { status: OrderStatus; orders: number }[];
  data: OrderQueueRow[];
}

export interface AdvanceResult {
  id: string;
  status: OrderStatus;
  trackingRef: string | null;
  moved: boolean;
}

export interface CancelResult {
  id: string;
  status: string;
  already: boolean;
  coinsReturned: number;
  balance: number;
  payment: string;
}

export interface RefundResult {
  id: string;
  status: 'refunded';
  coinsReturned: number;
  balance: number;
  money: 'refunded' | 'failed' | 'none';
  amount: number;
}

// ─── GET/POST/PUT/DELETE /admin/shop/items ─────────────────────────────────

export interface CatalogueItem {
  id: string;
  title: string;
  description: string;
  /** Paise. */
  price: number;
  mrp: number | null;
  /** What it costs when coins pay all of it: the figure somebody set, or the price rounded up as the till does. */
  coinPrice: number;
  /** Whether that figure was typed on the item rather than divided out of the price. */
  coinPriceSet: boolean;
  category: string;
  subcategory: string | null;
  /** The other places it is listed besides its own shelf (D-127): a tee filed on Men › Clothing, shown on Women too. */
  alsoIn: ShopPlacement[];
  /** Its own mode, or null to follow the shop's. */
  paymentMode: PaidWith | null;
  /** The mode in force: its own or the shop's — coins for everything while there is no payment gateway (D-109). */
  effectivePaymentMode: PaidWith;
  emoji: string | null;
  imageUrl: string | null;
  images: string[];
  badge: string | null;
  ribbon: string | null;
  isDeal: boolean;
  featured: boolean;
  tags: string[];
  sizes: string[];
  colors: { name: string; hex: string }[];
  highlights: { icon?: string; label: string; value: string }[];
  features: { icon?: string; title: string; caption: string }[];
  specs: { icon?: string; label: string; value: string }[];
  /**
   * The promises around it (D-130). Absent on an API from before then.
   * `returnDays` null follows the shop's window; 0 is "No return".
   */
  handlingDays?: number;
  sellerName?: string | null;
  returnDays?: number | null;
  warranty?: { summary: string; details: string | null } | null;
  manufacturerInfo?: ManufacturerInfo | null;
  popularity: number;
  rating: { average: number; count: number };
  stock: { onHand: number; lowStockAt: number; low: boolean; out: boolean };
  sold: { orders: number; units: number };
  active: boolean;
  sort: number;
  listedAt: string | null;
  updatedAt: string | null;
}

export interface ShopSettings {
  /** The shop's mode in force: coins while there is no payment gateway, whatever ⚙ says (D-109). */
  paymentMode: PaidWith;
  /** What ⚙ `commerce.paymentMode` says — in force again once a gateway is connected. Absent on an older API. */
  configuredPaymentMode?: PaidWith;
  /** False while there is no payment gateway: products sell for coins only and money modes are refused. Absent on an older API. */
  moneyPayments?: boolean;
  coinValuePaise: number;
  coinShareMin: number;
  coinShareMax: number;
  currency: string;
  /** What a product with no figure of its own promises (D-130). Absent on an older API. */
  returnWindowDays?: number;
  sellerName?: string;
}

/** The maker's facts a product's "All details" shows (D-130). Every one may be empty. */
export interface ManufacturerInfo {
  manufacturer: string | null;
  packer: string | null;
  importer: string | null;
  countryOfOrigin: string | null;
  genericName: string | null;
  netQuantity: string | null;
}

export interface Catalogue {
  total: number;
  offset: number;
  limit: number;
  shop: ShopSettings;
  data: CatalogueItem[];
}

export interface CatalogueItemResult {
  created?: boolean;
  shop: ShopSettings;
  item: CatalogueItem;
}

/**
 * `POST /admin/shop/items/import` — a spreadsheet's worth of products.
 *
 * No `data`: two thousand catalogue items with their stock and shelves is a
 * response nobody reads. The counts, the skipped lines and the slugs
 * written are what the panel shows.
 */
export interface ItemImportResult {
  dryRun: boolean;
  created: number;
  updated: number;
  /** Rows the sheet named twice; the last one wins. */
  duplicates: number;
  /** Rows with no image column given the photos named after their ID. */
  imagesById?: number;
  failed: { line: number | null; title: string; reason: string }[];
  ids: string[];
}

// ─── GET /admin/leaderboard (RULES §L, D-89) ───────────────────────────────

/** One rung of the prize ladder, as ⚙ `leaderboard.tiers` holds it. */
export interface LeaderboardTierConfig {
  fromRank: number;
  toRank: number;
  coins: number;
  perks: string[];
  /** The operator's own words. Absent, the server derives one from the ranks. */
  label?: string;
}

export interface LeaderboardStep {
  title: string;
  detail: string;
}

/** The leaderboard section of the config, as the page's forms read it. */
export interface LeaderboardConfig {
  timezones: Record<string, string>;
  countryNames: Record<string, string>;
  score: { stepsPerPoint: number; perWorkout: number; perChallenge: number };
  tiers: LeaderboardTierConfig[];
  banner: { kicker: string; title: string; subtitle: string };
  note: string;
  howItWorks: LeaderboardStep[];
  /** What a closed week tells the member, one line per outcome (D-90). */
  outcomes: Record<'paid' | 'held' | 'skipped' | 'none', string>;
  closeAfterHours: number;
  boardSize: number;
}

/** What `GET /leaderboard/reward-tiers` answers the app with, for the preview. */
export interface LeaderboardPreview {
  scope: string;
  tiers: { id: string; fromRank: number; toRank: number; label: string; coins: number; perks: string[] }[];
  howItWorks: LeaderboardStep[];
  note: string;
  banner?: { kicker: string; title: string; subtitle: string };
}

export interface AdminLeaderboard {
  /** Every board there is — a country with a zone of its own, plus the shop's. */
  countries: string[];
  country: string;
  /** The country for people — "India". */
  scope: string;
  zone: string;
  config: LeaderboardConfig;
  /** The words exactly as the app will receive them for this country. */
  preview: LeaderboardPreview;
  period: {
    id: string;
    start: string;
    end: string;
    resetsAt: string;
    closeAfterHours: number;
    ranked: number;
  };
  /** False while step-derived rewards are switched off (⚙ `coins.steps.enabled`). */
  payable: boolean;
  totals: {
    coinsPerWeek: number;
    lastPaidRank: number;
    paidPlacesFilled: number;
    ranked: number;
  };
  /** A page of the live standings. `offset` is places, so rank survives it. */
  total: number;
  limit: number;
  offset: number;
  standings: {
    rank: number;
    userId: string;
    name: string;
    /** As the app writes it — "Asha R." */
    publicName: string;
    score: number;
    steps: number;
    workouts: number;
    challenges: number;
    coins: number;
    perks: string[];
    tierLabel: string | null;
    reachedAt: string | null;
  }[];
  lastClosed: {
    id: string;
    start: string;
    end: string;
    closedAt: string | null;
    ranked: number;
    coinsPaid: number;
    /** Owed by the ladder but not credited — the step-rewards switch. */
    coinsOwed: number;
    excluded: number;
    /** How many places the week paid anything to, of which `winners` is a page. */
    winnersTotal: number;
    winnerLimit: number;
    winnerOffset: number;
    winners: {
      rank: number;
      userId: string;
      /** The member's own name; the id is beside it, never instead of it. */
      name: string;
      /** As the app writes it on the board — "Asha R." */
      publicName: string;
      score: number;
      coins: number;
      granted: number;
      perks: string[];
      excluded: boolean;
      paid: boolean;
    }[];
  } | null;
}

// ─── GET/POST/PUT/DELETE /admin/tips (BACKEND §6.15) ───────────────────────

/** One line the app says in its own voice — a quote, or a tip with a heading. */
export interface TipRow {
  id: string;
  topic: string;
  /** Null for the quote cards, which are a line and nothing else. */
  title: string | null;
  text: string;
  sort: number;
  active: boolean;
  /** True for the line that is on that screen today. Absent on a write. */
  showingToday?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Tips {
  total: number;
  offset: number;
  limit: number;
  /** The places in the app a line can be written for. Closed — each is a card. */
  topics: string[];
  byTopic: {
    topic: string;
    lines: number;
    active: number;
    /** The id on that screen today, or null where the card is not drawn. */
    todayId: string | null;
  }[];
  totals: {
    lines: number;
    active: number;
    /** Topics with nothing live: a screen whose card is simply missing. */
    silentTopics: string[];
  };
  data: TipRow[];
  nextCursor: null;
}

export interface TipResult {
  created?: boolean;
  tip: TipRow;
}

/** One invite card, as `/admin/referral-cards` lists it. */
export interface ReferralCardRow {
  id: string;
  screen: string;
  title: string;
  message: string;
  ctaLabel: string;
  accent: string;
  /** Where down the screen it sits: top, middle or bottom. */
  position: string;
  emoji: string;
  sort: number;
  active: boolean;
  /** True for the card that is on that screen today. */
  showingToday: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ReferralCards {
  total: number;
  offset: number;
  limit: number;
  /** The places in the app a card can be written for. Closed — each is a spot. */
  screens: string[];
  /** The tints the app can draw it in. Names, not colours. */
  accents: string[];
  /** The anchors a screen opens for it. Three: each is a real gap in the layout. */
  positions: string[];
  byScreen: {
    screen: string;
    cards: number;
    active: number;
    /** The id on that screen today, or null where no card is drawn. */
    todayId: string | null;
  }[];
  totals: {
    cards: number;
    active: number;
    /** Screens carrying no card: the invite is simply absent there. */
    silentScreens: string[];
  };
  data: ReferralCardRow[];
  nextCursor: null;
}

export interface ReferralCardResult {
  created?: boolean;
  card: ReferralCardRow;
}

export interface TipsAddResult {
  added: number;
  /** Lines the topic already held, word for word. */
  skipped: number;
  ids: string[];
}

// ─── Badges by hand, and broadcasts ────────────────────────────────────────

export interface GrantBadgeResult {
  achievementId: string;
  label: string;
  granted: boolean;
  already: boolean;
  unlockedAt: string | null;
  via: string | null;
  rewardCoins: number;
  paid?: boolean;
}

export interface BroadcastPreview {
  matched: number;
  overflow: boolean;
  ceiling: number;
  sample: string[];
}

export interface BroadcastResult {
  id: string;
  recipients: number;
  created: number;
  duplicate: number;
  suppressed: number;
  pushed: number;
  deferred: number;
  notPushed: number;
  tookMs: number;
}

// ─── GET /admin/shop/items/:id/insight ─────────────────────────────────────

/** One member, as every shop read names them. */
export interface ShopMember {
  id: string;
  name: string;
  email: string | null;
}

export interface ItemInsight {
  shop: ShopSettings;
  item: CatalogueItem;
  /** Excludes cancelled and refunded orders. */
  sales: { orders: number; units: number; goods: number; coinsUsed: number; moneyPaid: number };
  /** Who wants it and has not bought it — the restock argument. */
  wanted: { baskets: number; basketUnits: number; wishlists: number; short: number };
  orders: {
    id: string;
    number: string;
    member: ShopMember;
    status: OrderStatus;
    quantity: number;
    price: number;
    coinsUsed: number;
    moneyPaid: number;
    size: string | null;
    color: string | null;
    placedAt: string | null;
  }[];
  reviews: {
    average: number;
    count: number;
    histogram: { rating: number; reviews: number }[];
    data: {
      id: string;
      member: ShopMember;
      authorName: string;
      rating: number;
      title: string | null;
      body: string;
      verified: boolean;
      createdAt: string | null;
    }[];
  };
  trail: {
    id: string;
    action: string;
    actorId: string | null;
    before: unknown;
    after: unknown;
    at: string | null;
  }[];
  /** Product-page opens by signed-in members over the last year (D-128). Absent from an older API. */
  views?: { members: number; views: number };
  /** Questions asked on the product page, by where they stand (D-128). Absent from an older API. */
  questions?: { pending: number; answered: number; rejected: number };
}

export interface ItemDeleteResult {
  deleted: true;
  id: string;
  basketsTidied: number;
  savesRemoved: number;
  reviewsRemoved: number;
}

// ─── GET /admin/shop/categories ────────────────────────────────────────────

/** The figures a shelf is measured by, whether it is a category or a subcategory. */
export interface ShelfMeasure {
  items: number;
  active: number;
  retired: number;
  outOfStock: number;
  lowStock: number;
  onHandUnits: number;
  /** Paise of stock on the shelf, at selling price. */
  stockValue: number;
  unitsSold: number;
  /** Paise of goods sold, at the price each order charged. */
  goodsSold: number;
  coinsUsed: number;
  moneyPaid: number;
  /** Saves plus basket units: wanted, and not an order yet. */
  wanted: number;
  rating: { average: number; count: number };
}

export interface ShopSubcategory extends ShelfMeasure {
  name: string;
  sort: number;
  /** A retired subcategory is off the app's chips; its items stay where they are. */
  subActive: boolean;
  /** Items filed elsewhere and also listed under this one; the measures are of what is filed here. */
  alsoListed: number;
}

/** One place an item is listed: a shelf, and optionally one of its subcategories (D-127). */
export interface ShopPlacement {
  category: string;
  subcategory: string | null;
}

export interface ShopCategory extends ShelfMeasure {
  /** The slug every item carries, and what a filter link sends. */
  category: string;
  /** What a member reads — "Clothes" over `clothing`. */
  name: string;
  description: string;
  /** The glyph the app draws the shelf with. */
  icon: string;
  sort: number;
  /** A retired shelf is off the app altogether. */
  shelfActive: boolean;
  /** The department it hangs under — Men, Women, Kids, Sports — or null: the app lists it under "More" (D-127). */
  department: string | null;
  /** "Men › Clothing": how a dropdown tells three shelves called Clothing apart. */
  path: string;
  /** The tile's photo; null draws the icon. */
  imageUrl: string | null;
  /** Items filed elsewhere and also listed here; the measures are of what is filed here. */
  alsoListed: number;
  subcategories: ShopSubcategory[];
  unfiled: number;
}

/**
 * The top of the shop's tree — Men, Women, Kids, Sports (D-127). Nothing is
 * filed on a department: its measures are of every item listed on any of
 * its shelves, each counted once.
 */
export interface ShopDepartment extends ShelfMeasure {
  department: string;
  name: string;
  description: string;
  icon: string;
  imageUrl: string | null;
  sort: number;
  /** A retired department is off the app; its shelves read as "More" there. */
  departmentActive: boolean;
  /** Its shelves' slugs, in the order the app draws them. */
  shelves: string[];
}

export interface Categories {
  /** The glyphs a shelf may be drawn with, as the API offers them. */
  icons: string[];
  shop: ShopSettings;
  totals: ShelfMeasure;
  departments: ShopDepartment[];
  /** Shelves under no department. */
  unplaced: string[];
  data: ShopCategory[];
}

export interface DepartmentDeleteResult extends Categories {
  deleted: true;
  /** Shelves that moved as it went. */
  moved: number;
  movedTo: string | null;
}

export interface StarterTreeResult extends Categories {
  created: { departments: number; shelves: number; subcategories: number };
}

export interface CategoryResult extends Categories {
  created?: boolean;
  slug?: string;
}

export interface CategoryDeleteResult extends Categories {
  deleted: true;
  /** Items that changed shelf as it went, each one unfiled. */
  moved: number;
  movedTo: string | null;
}

export interface SubcategoryResult extends Categories {
  moved: number;
  /** Set when the new name already had items: it was a merge, not a rename. */
  mergedWith: number | null;
}

/** `updateSubcategory`: the merge is reported by name, since the row it merged into is the answer. */
export interface SubcategoryEditResult extends Categories {
  moved: number;
  mergedWith: string | null;
}

export interface SubcategoryDeleteResult extends Categories {
  deleted: true;
  moved: number;
  reassignedTo: string | null;
}

export interface RecategoriseResult extends Categories {
  moved: number;
  missing: string[];
}

// ─── GET/POST/PUT/DELETE /admin/shop/coupons ───────────────────────────────

export type CouponState = 'live' | 'scheduled' | 'expired' | 'exhausted' | 'inactive';

export interface Coupon {
  code: string;
  title: string;
  kind: 'percent' | 'flat';
  /** 1–100 for a percent coupon; paise for a flat one. */
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
  startsAt: string | null;
  endsAt: string | null;
  maxRedemptions: number | null;
  redemptions: number;
  remaining: number | null;
  perUserLimit: number;
  active: boolean;
  state: CouponState;
  /** Paise the orders holding it actually took off. */
  given: number;
  orders: number;
  goods: number;
  cancelledOrders: number;
  /** It may be deleted rather than retired: nothing ever used it. */
  deletable: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CouponShop {
  couponsEnabled: boolean;
  paymentMode: PaidWith;
  coinValuePaise: number;
  currency: string;
}

export interface Coupons {
  total: number;
  offset: number;
  limit: number;
  shop: CouponShop;
  totals: { coupons: number; redemptions: number; given: number };
  data: Coupon[];
}

export interface CouponDetail {
  created?: boolean;
  shop: CouponShop;
  coupon: Coupon;
  usage: { member: ShopMember; count: number; atLimit: boolean; lastAt: string | null }[];
  orders: {
    id: string;
    number: string;
    member: ShopMember;
    status: OrderStatus;
    subtotal: number;
    total: number;
    discount: number;
    placedAt: string | null;
  }[];
}

export interface CouponDeleteResult {
  deleted: true;
  code: string;
  basketsCleared: number;
}

// ─── GET /admin/shop/baskets, /admin/shop/demand ───────────────────────────

export interface BasketShop {
  paymentMode: PaidWith;
  coinValuePaise: number;
  currency: string;
  couponsEnabled: boolean;
}

export interface BasketRow {
  member: { id: string; name: string; email: string | null; phone: string | null };
  lines: number;
  units: number;
  /** Paise, at today's prices — a basket holds references, not snapshots. */
  value: number;
  couponCode: string | null;
  /** Lines short of stock: kept by their basket, refused at checkout. */
  blocked: number;
  /** Lines whose item is off the shelf; their next basket open drops these. */
  offShelf: number;
  titles: string[];
  updatedAt: string | null;
  createdAt: string | null;
  stale: boolean;
  lastOrderAt: string | null;
  orderedSince: boolean;
}

export interface Baskets {
  total: number;
  offset: number;
  limit: number;
  shop: BasketShop;
  totals: { baskets: number; units: number; value: number; blocked: number; offShelf: number; staleDays: number };
  data: BasketRow[];
}

export interface BasketLine {
  itemId: string;
  title: string;
  emoji: string | null;
  imageUrl: string | null;
  category: string | null;
  quantity: number;
  size: string | null;
  color: string | null;
  price: number;
  lineTotal: number;
  coinPrice: number;
  paymentMode: PaidWith | null;
  effectivePaymentMode: PaidWith;
  onHand: number;
  /** Why a checkout would refuse this line, or null where it would not. */
  problem: string | null;
  /** Their own basket draws this line. */
  visibleToMember: boolean;
  addedAt: string | null;
}

export interface BasketDetail {
  member: { id: string; name: string; email: string | null; phone: string | null };
  shop: BasketShop;
  basket: {
    lines: BasketLine[];
    units: number;
    value: number;
    couponCode: string | null;
    /** Lines a checkout would refuse and that will still be there next time. */
    blocked: number;
    /** Lines pointing at an item off the shelf, which the read has just dropped. */
    offShelf: number;
    updatedAt: string | null;
  };
  /**
   * The quote on their screen — the same call the app makes, so the coupon
   * as applied and its problem text are exactly what they are reading. A
   * subset of the API's quote: the fields a basket panel draws.
   */
  quote: {
    currency: string;
    paymentMode: PaidWith;
    mrpTotal: number;
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    payable: number;
    coinValuePaise: number;
    coinsMin: number;
    coinsMax: number;
    coinsShort: number;
    coinsApplied: number;
    coinsValue: number;
    coupon: { code: string; title: string; discount: number; problem: string | null } | null;
    inCoins: { goods: number; discount: number; shipping: number; total: number } | null;
  };
  wishlist: {
    itemId: string;
    title: string;
    emoji: string | null;
    imageUrl: string | null;
    price: number;
    onHand: number;
    active: boolean;
    buyable: boolean;
    addedAt: string | null;
  }[];
}

export interface DemandRow {
  itemId: string;
  title: string;
  emoji: string | null;
  category: string | null;
  price: number;
  active: boolean;
  saved: number;
  inBaskets: number;
  units: number;
  onHand: number;
  low: boolean;
  out: boolean;
  wanted: number;
  short: number;
}

export interface Demand {
  total: number;
  offset: number;
  limit: number;
  data: DemandRow[];
}

// ─── GET/DELETE /admin/shop/reviews ────────────────────────────────────────

export interface ReviewRow {
  id: string;
  item: { id: string; title: string; emoji: string | null; active: boolean; rating: { average: number; count: number } };
  member: ShopMember;
  authorName: string;
  rating: number;
  title: string | null;
  body: string;
  /** They had bought it when they wrote this. Set once, never revisited. */
  verified: boolean;
  /** They hold an order for it now — which a refund can change. */
  stillHoldsAnOrder: boolean;
  /**
   * Its photos, whatever their verdict (D-130). A rejected one's bytes are
   * deleted, so it has no address. Absent on an older API.
   */
  photos?: ReviewPhotoRow[];
  /** Who reported it and why (D-140). Absent on an older API. */
  reports?: ReviewReports;
  createdAt: string | null;
  updatedAt: string | null;
}

/** A review's reports (D-140): `open` is since the team last kept it. Reporters are not named. */
export interface ReviewReports {
  total: number;
  open: number;
  /** Off the product page for everyone but its writer until the team looks. */
  hidden: boolean;
  hiddenAt: string | null;
  seenAt: string | null;
  latest: { reason: string; note: string | null; at: string | null }[];
}

/** `POST /admin/shop/reviews/:id/keep` */
export interface ReviewKeepResult {
  id: string;
  itemId: string;
  unhidden: boolean;
  reportsWaiting: number;
}

export type ReviewPhotoStatus = 'approved' | 'pending' | 'rejected';

export interface ReviewPhotoRow {
  id: string;
  status: ReviewPhotoStatus;
  url: string | null;
  at: string | null;
}

export interface Reviews {
  total: number;
  offset: number;
  limit: number;
  summary: { reviews: number; average: number; histogram: { rating: number; reviews: number }[] };
  /** Photos waiting for a verdict, across every review (D-130). */
  photosWaiting?: number;
  /** Reviews reported since the team last looked, across every review (D-140). */
  reportsWaiting?: number;
  data: ReviewRow[];
}

/** `POST /admin/shop/reviews/:id/photos/:photoId` */
export interface ReviewPhotoVerdictResult {
  id: string;
  itemId: string;
  photoId: string;
  status: ReviewPhotoStatus;
  changed: boolean;
  photosWaiting: number;
}

/** `PUT /admin/shop/reviews/:id` */
export interface ReviewEditResult {
  id: string;
  itemId: string;
  changed: string[];
  review: { rating: number; title: string | null; body: string; verified: boolean };
  rating: { average: number; count: number };
}

export interface ReviewDeleteResult {
  deleted: true;
  id: string;
  itemId: string;
  rating: { average: number; count: number };
}

// ─── GET /admin/notifications ──────────────────────────────────────────────

export type NotificationCategory = 'activity' | 'reward' | 'system';

export interface NotificationRow {
  id: string;
  member: ShopMember;
  topic: string;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  readAt: string | null;
  pushedAt: string | null;
  pushDeferredUntil: string | null;
  /** A push still waiting for the quiet window to end. */
  pushPending: boolean;
  /** A broadcast stamps one key on every row it writes. */
  dedupeKey: string | null;
  createdAt: string | null;
}

export interface Notifications {
  total: number;
  offset: number;
  limit: number;
  window: { days: number; from: string | null };
  totals: { sent: number; read: number; unread: number; pushed: number; deferred: number; notPushed: number };
  byTopic: { topic: string; category: NotificationCategory; sent: number; read: number }[];
  byDay: { day: string; sent: number }[];
  data: NotificationRow[];
}

export interface NotificationDeleteResult {
  deleted: true;
  id: string;
  userId: string;
  wasRead: boolean;
  wasPushed: boolean;
  cancelledPush: boolean;
}

export interface BroadcastRow {
  id: string;
  at: string | null;
  actorId: string | null;
  topic: string;
  title: string;
  message: string;
  segment: Record<string, unknown>;
  reason: string | null;
  /** What the send itself reported, at the time. */
  sent: {
    recipients: number;
    created: number;
    duplicate: number;
    suppressed: number;
    pushed: number;
    deferred: number;
    notPushed: number;
  };
  /** And what is true now. */
  live: { rows: number; read: number; pushed: number; pending: number; openRate: number };
  /** Rows nobody has opened — what a retraction could still remove. */
  retractable: number;
}

export type Broadcasts = Paged<BroadcastRow>;

export interface RetractResult {
  retracted: true;
  dedupeKey: string;
  removed: number;
  leftBecauseRead: number;
  alreadyPushed: number;
}

// ─── GET /admin/support/tickets ────────────────────────────────────────────

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface TicketRow {
  id: string;
  reference: string;
  subject: string;
  category: string;
  status: TicketStatus;
  member: { id: string; name: string; email: string | null; phone: string | null };
  messages: number;
  lastFrom: 'user' | 'support';
  lastMessage: string;
  lastAt: string | null;
  /** Their word was the last one: this is ours to answer. */
  waitingOnUs: boolean;
  waitingHours: number;
  platform: string | null;
  appVersion: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Tickets {
  total: number;
  offset: number;
  limit: number;
  totals: { tickets: number; waitingOnUs: number; oldestWaitHours: number; oldestWaitReference: string | null };
  byStatus: { status: TicketStatus; tickets: number }[];
  byCategory: { category: string; tickets: number }[];
  data: TicketRow[];
}

export interface TicketDetail {
  ticket: {
    id: string;
    reference: string;
    subject: string;
    category: string;
    status: TicketStatus;
    messages: { id: string; from: 'user' | 'support'; body: string; createdAt: string | null }[];
    /** What the phone was running when it was opened. */
    context: { appVersion: string | null; platform: string | null; osVersion: string | null; deviceId: string | null };
    waitingOnUs: boolean;
    waitingHours: number;
    createdAt: string | null;
    updatedAt: string | null;
  };
  member: { id: string; name: string; email: string | null; phone: string | null; tier: string | null; since: string | null };
  otherTickets: { id: string; reference: string; subject: string; status: TicketStatus; createdAt: string | null }[];
  /** Set on a reply: whether the member was told, and where the push went. */
  notified?: { status: string; push: string } | null;
}

export interface TicketDeleteResult {
  deleted: true;
  id: string;
  reference: string;
}

// ─── GET /admin/support/faqs and /admin/support/guide ──────────────────────

export interface FaqRow {
  id: string;
  category: string;
  question: string;
  answer: string;
  tags: string[];
  sort: number;
  active: boolean;
  /** Also on the public website (RULES P22); off keeps it in the app only. */
  website: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Faqs {
  total: number;
  offset: number;
  limit: number;
  categories: string[];
  byCategory: { category: string; articles: number; active: number }[];
  totals: { articles: number; active: number; onWebsite: number; emptyCategories: string[] };
  data: FaqRow[];
}

export interface FaqResult {
  created?: boolean;
  article: FaqRow;
}

export interface GuideSection {
  id: string;
  title: string;
  summary: string;
  icon: string;
  tint: string;
  steps: { title: string; body: string }[];
  sort: number;
  active: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Guide {
  /** Closed lists: the app parses both and refuses what it cannot draw. */
  icons: string[];
  tints: string[];
  totals: { sections: number; active: number; steps: number };
  data: GuideSection[];
}

export interface GuideResult extends Guide {
  created?: boolean;
}

// ─── GET/PUT /admin/config ─────────────────────────────────────────────────

export interface AppConfigSection {
  section: string;
  /** What the server is using right now. */
  effective: unknown;
  /** The same section as the code ships it. */
  defaults: unknown;
  /** Where the two have parted, key by key. */
  overrides: { path: string; value: unknown; default: unknown }[];
  /** Keys another page owns, and which page. */
  managedElsewhere: { prefix: string; by: string; why: string }[];
  /** The curated Steps config page also covers this section. */
  alsoOnStepsPage: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AppConfigView {
  sections: AppConfigSection[];
  /** Paths that may hold null — the boxes a panel may let somebody empty. */
  nullable: string[];
  totals: { sections: number; overrides: number; changed: number };
}

// ─── One day, minute by minute (D-53, D-88) ────────────────────────────────

/** The wall-clock pieces of a minute, in the member's own zone. */
export type TimelineParts = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
  second: number;
};

export type TimelineClaim = {
  deviceId: string;
  name: string;
  steps: number;
  timedSteps: number;
  untimedSteps: number;
  picked: boolean;
};

export type TimelineRow = {
  at: string;
  epochMs: number;
  parts: TimelineParts;
  steps: number;
  pickedDeviceId: string | null;
  rejectedSteps: number;
  overlap: boolean;
  claims: TimelineClaim[];
};

export type TimelineDevice = {
  deviceId: string;
  name: string;
  deviceSteps: number;
  /**
   * Of `deviceSteps`, what the phone's own motion gate held back as counted
   * in a vehicle (tracker 2.9: while Activity Recognition said so; it can
   * fall when a held walk is given back). Already out of everything the day
   * was scored on, so it is why this row's raw count can read higher than
   * the steps it was counted for. 0 before tracker 2.8.
   */
  gatedSteps: number;
  /** Whether this phone's own counter answered for the day, or a Health Connect app did. */
  source: string | null;
  winnerApp: string | null;
  shownApp: string | null;
  shownSteps: number | null;
  sourcesStatus: string | null;
  sources: StepDayDevice['sources'];
  countedSteps: number;
  rejectedSteps: number;
  minutesClaimed: number;
  minutesKept: boolean;
  firstSeenAt: string | null;
  counting: { from: string | null; to: string | null }[];
  rejected: boolean;
  rejectedAt: string | null;
  rejectedBy: string | null;
  rejectedNote: string | null;
};

/** Contiguous minutes that agree on the phone they went to. */
export type TimelineRun = {
  from: string;
  to: string;
  fromParts: TimelineParts;
  epochMs: number;
  minutes: number;
  steps: number;
  rejectedSteps: number;
  pickedDeviceId: string | null;
  overlap: boolean;
  deviceIds: string[];
};

export type StepsTimeline = {
  userId: string;
  localDay: string;
  timezone: string;
  totals: {
    steps: number;
    rejectedSteps: number;
    minutes: number;
    overlapMinutes: number;
    devices: number;
    rejectedDevices: number;
  };
  /** The day as it was scored, and the source its figure came from; null when nothing scored it. */
  scored: {
    steps: number;
    verifiedSteps: number;
    verified: boolean;
    source: string | null;
    answeredBy: StepSource | null;
    phonesAdded: boolean;
    scoredAt: string | null;
  } | null;
  /**
   * Every source the day saw, with its own twenty-four hours. The phone
   * counter's hours are the minutes below; an app's are the hours its own
   * tracker computed, and `null` where it computed none — which is not the
   * same as none walked.
   */
  sources: (StepSource & { hourly: number[] | null })[];
  /** The same sources hour by hour, midnight first. */
  sourceHours: {
    hour: number;
    steps: number;
    bySource: { key: string; appName: string; answered: boolean; steps: number }[];
  }[];
  devices: TimelineDevice[];
  withoutMinutes: string[];
  hours: {
    hour: number;
    steps: number;
    rejectedSteps: number;
    minutes: number;
    overlapMinutes: number;
    devices: (string | null)[];
  }[];
  runs: TimelineRun[];
  rows: TimelineRow[];
  truncated: boolean;
};

/** What `PUT .../devices/rejected` answers with. */
export type DayRejections = {
  localDay: string;
  devices: {
    deviceId: string;
    name: string;
    rejected: boolean;
    rejectedAt: string | null;
    rejectedBy: string | null;
    note: string | null;
  }[];
  day: { steps: number; verifiedSteps: number };
};

// ─── GET/POST/PUT/DELETE /admin/challenges (RULES C1–C5) ───────────────────

export type ChallengeState = 'live' | 'upcoming' | 'ended' | 'retired';

export interface AdminChallenge {
  /** The id every completion row keys on. Fixed once created. */
  id: string;
  title: string;
  description: string;
  emoji: string;
  metric: string;
  cadence: string;
  goal: number;
  /** What finishing it pays, in coins (D-32). */
  rewardCoins: number;
  rewardsBadge: boolean;
  badgeId: string | null;
  /** The badge's own name, so a list never shows a bare id. */
  badgeLabel: string | null;
  /** The badge it names is not there any more. */
  badgeMissing: boolean;
  startsOn: string | null;
  endsOn: string | null;
  active: boolean;
  sort: number;
  state: ChallengeState;
  completions: {
    total: number;
    members: number;
    /** Coins actually paid: the ceiling and the coins switch can make this less than the reward. */
    granted: number;
    unpaid: number;
    lastAt: string | null;
  };
  updatedAt: string | null;
}

export interface ChallengeConfig {
  achievementCoinsEnabled: boolean;
  stepCoinsEnabled: boolean;
  upcomingDays: number;
  timezone: string;
  today: string;
}

export interface Challenges extends Paged<AdminChallenge> {
  metrics: string[];
  cadences: string[];
  config: ChallengeConfig;
  /** Of the whole shelf, whatever this page is showing. */
  totals: {
    challenges: number;
    live: number;
    upcoming: number;
    retired: number;
    completions: number;
    granted: number;
    unpaid: number;
  };
  /**
   * The two answers to "why has a completion not paid", found by query.
   *
   * Both used to be a filter over the whole list, which a page cannot do —
   * and both are the sort of thing an operator wants named rather than
   * counted, so each is a handful of rows and capped at a dozen.
   */
  attention: {
    unpaid: { id: string; title: string; unpaid: number }[];
    badgeMissing: { id: string; title: string; badgeId: string }[];
  };
}

export interface ChallengeResult {
  created?: boolean;
  config: ChallengeConfig;
  challenge: AdminChallenge;
}

export interface ChallengeDeleteResult extends Challenges {
  deleted: true;
  id: string;
}

// ─── GET/POST/PUT/DELETE /admin/achievements (RULES C7) ────────────────────

export interface AdminAchievement {
  id: string;
  label: string;
  title: string;
  value: number;
  metric: string;
  /** What unlocks it on its own; null for one only a challenge pays. */
  rule: string | null;
  threshold: number | null;
  rewardCoins: number;
  sort: number;
  /** The challenges that pay it out. */
  awardedBy: { id: string; title: string; active: boolean }[];
  /** Nothing can unlock it: no rule, and no challenge awards it. */
  unreachable: boolean;
  members: number;
  lastAt: string | null;
  updatedAt: string | null;
}

export interface Achievements extends Paged<AdminAchievement> {
  metrics: string[];
  rules: string[];
  config: { achievementCoinsEnabled: boolean };
  /** Of the whole shelf, whatever this page is showing. */
  totals: { achievements: number; unlocked: number; unreachable: number; coinsOnOffer: number };
}

/**
 * The badge shelf by name alone.
 *
 * A challenge's badge dropdown needs every badge to choose from, which the
 * paged list cannot give it — `GET /admin/achievements/picker` is the same
 * shelf with three fields per row and no joins.
 */
export interface AchievementPickerRow {
  id: string;
  label: string;
  title: string;
  rewardCoins: number;
}

export interface AchievementPicker {
  total: number;
  data: AchievementPickerRow[];
}

export interface AchievementResult {
  created?: boolean;
  config: { achievementCoinsEnabled: boolean };
  achievement: AdminAchievement;
}

export interface AchievementDeleteResult extends Achievements {
  deleted: true;
  id: string;
}

// ─── GET/POST/PUT/DELETE /admin/foods (RULES N8, N11) ──────────────────────

export interface AdminFood {
  id: string;
  name: string;
  portion: string;
  emoji: string;
  /** A library image, or null where the emoji still stands in (RULES R18). */
  imageUrl: string | null;
  /** Which diets it suits. Empty suits everyone (RULES N12). */
  dietTypes: string[];
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  /** One of the add-meal screen's shortcut tiles. */
  quickAdd: boolean;
  sort: number;
  active: boolean;
  updatedBy: string;
  updatedAt: string | null;
}

export interface FoodPage {
  data: AdminFood[];
  nextCursor: string | null;
  total: number;
}

/** What `POST /admin/foods/import` answers — the spreadsheet's result. */
export interface FoodImportResult {
  dryRun: boolean;
  created: number;
  updated: number;
  /** Rows the sheet repeated; the last one wins. */
  duplicates: number;
  failed: { line: number | null; name: string; reason: string }[];
  data: AdminFood[];
}

// ─── GET/POST/PUT/DELETE /admin/diet-plans (RULES N10) ─────────────────────

export interface AdminPlanItem {
  name: string;
  quantity: string;
}

export interface AdminPlanMeal {
  id?: string;
  slot: string;
  /** 24-hour `HH:mm`, in the member's own local time. */
  time: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  items: AdminPlanItem[];
}

export interface AdminPlanDay {
  label: string;
  meals: AdminPlanMeal[];
}

export interface AdminPlan {
  id: string;
  name: string;
  description: string;
  emoji: string;
  dietTypes: string[];
  mealPlans: string[];
  days: AdminPlanDay[];
  active: boolean;
  sort: number;
  updatedBy: string;
  updatedAt: string | null;
}

/**
 * A page of the library.
 *
 * Paged more tightly than the rest (ten a page): a plan carries every day of
 * itself with every meal inside it, so twenty plans are a payload a browser
 * has to parse before it draws anything.
 */
export interface AdminPlans extends Paged<AdminPlan> {
  /** Of every plan there is, whatever this page is showing. */
  totals: { plans: number; active: number; days: number };
}

// ─── GET /admin/nutrition/overview (RULES N4) ──────────────────────────────

export interface NutritionOverview {
  foods: { total: number; active: number; retired: number; quickAdd: number; custom: number };
  plans: {
    total: number;
    active: number;
    /** Members who picked a plan by hand; the rest take the server's choice (N10). */
    chosen: number;
    serverChoice: number;
    /**
     * The ten plans members are actually on, most chosen first. The whole
     * library, paged and editable, is the Diet plans page; this says which
     * of them is carrying the members.
     */
    data: { id: string; name: string; active: boolean; days: number; members: number }[];
  };
  members: {
    profiles: number;
    logging: number;
    entries: number;
    dietTypes: { value: string; members: number }[];
    mealPlans: { value: string; members: number }[];
    goals: { value: string; members: number; averageCalories: number }[];
  };
  /** ⚙ `nutrition.*`: what a member starts with, and the limits on logging. */
  defaults: {
    defaultGoals: { calories: number; proteinG: number; carbsG: number; fatsG: number };
    defaultPreferences: { dietType: string; mealPlan: string; goal: string };
    maxEntriesPerSave: number;
    maxAgeDays: number;
    searchLimit: number;
    libraryPageSize: number;
  };
}

// ─── GET/POST/PUT/DELETE /admin/training ───────────────────────────────────

export interface AdminExercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  /** Cardio work is timed; a lift is counted in reps. */
  isTimed: boolean;
  imageUrl: string | null;
  /** The templates that include it. */
  templates: { id: string; title: string }[];
  /** Sets members have logged of it. */
  logged: { sessions: number; members: number; lastAt: string | null };
}

export interface AdminWorkoutTemplate {
  id: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  muscleGroups: string[];
  exerciseIds: string[];
  /** Each one's name, in the order they are performed. */
  exercises: { id: string; name: string | null }[];
  /** Ids no exercise answers to — the app drops a template holding one. */
  missing: string[];
  sort: number;
}

export interface Training {
  muscleGroups: string[];
  equipment: string[];
  /** Of the whole gym, whatever these two pages are showing. */
  totals: { exercises: number; templates: number; broken: number; unused: number; sessions: number };
  /** Two lists, two pagers: `exerciseOffset` and `templateOffset`. */
  exercisePage: PageWindow;
  templatePage: PageWindow;
  exercises: AdminExercise[];
  templates: AdminWorkoutTemplate[];
}

/**
 * The exercise list by name alone.
 *
 * A template is built by choosing exercises in order, so that form needs the
 * whole list rather than a page of it — `GET /admin/training/exercises/picker`
 * is the same collection with four fields per row and no joins.
 */
export type ExercisePicker = Pick<AdminExercise, 'id' | 'name' | 'muscleGroup' | 'equipment' | 'isTimed'>;

export interface TrainingResult extends Training {
  created?: boolean;
  deleted?: true;
  id?: string;
}

// ─── The catalogue's image library (RULES R18) ─────────────────────────────

export interface MediaAsset {
  id: string;
  key: string;
  url: string;
  /** What it was called when it was chosen — what a sheet matches on. */
  filename: string;
  /**
   * The name as a sheet is matched against it — no case, no extension
   * (`bottle-750`). Unique in the library; null only on an older image that
   * shares its name with another and wants renaming.
   */
  nameKey?: string | null;
  /** The library folder it is filed in (`shoes/running`); '' is the top. */
  folder?: string;
  kind: string;
  contentType: string;
  bytes: number;
  /** Pixels, read when it was uploaded; null on older images. */
  width?: number | null;
  height?: number | null;
  /**
   * Who it is by and its open licence, read from the file when it was
   * uploaded (D-142); null for our own photos. Every image with one is
   * listed on the website's Photo credits page, and a replacement is read
   * again — so a photo of ours behind the same name drops its credit.
   */
  credit?: MediaCredit | null;
  uploadedBy?: string | null;
  uploadedAt: string | null;
  updatedAt?: string | null;
}

export interface MediaCredit {
  title: string | null;
  author: string | null;
  licence: string;
  licenceUrl: string | null;
  sourceUrl: string | null;
}

/** One folder of the image library, with what is filed directly in it. */
export interface MediaFolder {
  path: string;
  name: string;
  parent: string;
  count: number;
  bytes: number;
}

/** `GET /admin/media/folders`: the library's tree and totals. */
export interface MediaTree {
  folders: MediaFolder[];
  /** Images at the top of the library, in no folder. */
  top: { count: number; bytes: number };
  total: { count: number; bytes: number };
  /** Older images that share their name with another. */
  duplicates: number;
  storage: {
    configured: boolean;
    bucket: string | null;
    region: string | null;
    maxBytes: number;
    types: string[];
  };
}

/** A page of the library, `GET /admin/media`. */
export interface MediaPage {
  total: number;
  limit: number;
  offset: number;
  data: MediaAsset[];
}

/** Where the browser may put one file, and what it must send as its type. */
export interface SignedUpload {
  key: string;
  uploadUrl: string;
  contentType: string;
  /** Where it will be readable once it lands — not before. */
  url: string;
}

/** `GET /admin/steps/phones`: the fleet by platform, and what vouches for each key (D-104). */
export interface PhonesView {
  platforms: {
    platform: 'android' | 'ios';
    installs: number;
    signedIn: number;
    keyOnFile: number;
    attested: number;
    syncing: number;
    failures: { failure: string; installs: number }[];
  }[];
  proofs: { provider: string; verdict: string; count: number }[];
  ios: {
    bundleId: string;
    teamId: string | null;
    teamIdFrom: 'env' | 'config' | null;
    environments: string[];
    acceptsDevelopment: boolean;
  };
  windowDays: number;
}

// ─── Automated and scheduled messages (RULES M11) ────────────────────────────

export type AutomationKey =
  | 'morning_motivation'
  | 'afternoon_check'
  | 'goal_reached'
  | 'weekly_summary'
  | 'win_back'
  | 'app_update'
  | 'health_tip'
  | 'wishlist_goal';

export interface AutomationTemplate {
  id: string;
  slot: string;
  title: string;
  message: string;
  active: boolean;
}

export interface MessageFigures {
  sent: number;
  pushed: number;
  read: number;
}

export interface AutomationRow {
  key: AutomationKey;
  label: string;
  trigger: string;
  category: 'motivation' | 'information' | 'update' | 'offer' | 'reward';
  topic: string;
  preference: string;
  timing: 'hour' | 'event';
  dropInQuietHours: boolean;
  exemptFromCap: boolean;
  slots: { key: string; label: string; variables: string[] }[];
  enabled: boolean;
  hour: number | null;
  /** 0 = Monday … 6 = Sunday. */
  weekdays: number[];
  params: Record<string, unknown>;
  paramsDefaults: Record<string, unknown>;
  templates: AutomationTemplate[];
  customised: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  last7Days: MessageFigures;
}

export interface CampaignRow {
  id: string;
  name: string;
  category: 'motivation' | 'information' | 'update' | 'offer';
  title: string;
  message: string;
  link: string | null;
  segment: Record<string, unknown>;
  schedule: { kind: 'once' | 'daily' | 'weekly'; date: string | null; weekdays: number[]; hour: number };
  startsOn: string | null;
  endsOn: string | null;
  enabled: boolean;
  state: 'scheduled' | 'finished' | 'off';
  lastRunAt: string | null;
  createdBy: string | null;
  updatedAt: string | null;
  last30Days: MessageFigures;
  /** How it reaches them (RULES M13); a row from before channels is push only. */
  channels: { push: boolean; email: boolean; banner: boolean };
  email: { subject: string | null; ctaLabel: string | null; ctaUrl: string | null };
  banner: { placement: CampaignPlacement; ctaLabel: string; accent: CampaignAccent; emoji: string; days: number };
  couponCode: string | null;
  frequency: { kind: CampaignFrequency; days: number | null };
}

export type CampaignPlacement = 'home' | 'shop' | 'nutrition';
export type CampaignAccent = 'brand' | 'primary' | 'success' | 'gold';
export type CampaignFrequency = 'every_run' | 'once' | 'cooldown';

/** The behaviour half of a segment (RULES M13). */
export interface CampaignBehaviour {
  days?: number;
  topArea?: string;
  area?: string;
  areaMinMinutes?: number;
  areaMinOpens?: number;
  screen?: string;
  screenMinOpens?: number;
  did?: string;
  didNot?: string;
}

export interface AppArea {
  key: string;
  label: string;
  screens: string[];
}

/** `GET /admin/campaigns`: every campaign, and what the builder offers. */
export interface CampaignsData {
  campaigns: CampaignRow[];
  timezone: string;
  automationsOn: boolean;
  maxPerDay: number;
  emailConfigured: boolean;
  options: {
    links: string[];
    variables: string[];
    placements: CampaignPlacement[];
    accents: CampaignAccent[];
    frequencies: CampaignFrequency[];
    areas: AppArea[];
    coupons: { code: string; title: string }[];
  };
}

export interface CampaignResults {
  id: string;
  days: number;
  reached: number;
  deliveries: number;
  push: { written: number; pushed: number; read: number; capped: number; switchedOff: number };
  email: { sent: number; noConsent: number; capped: number; failed: number; notConfigured: number };
  banner: { given: number; shown: number; tapped: number; dismissed: number };
  after: { orderedWithin7Days: number; usedCoupon: number };
  byDay: { date: string; members: number }[];
  recent: {
    id: string;
    member: { id: string; name: string; email: string | null };
    at: string;
    push: string | null;
    pushed: boolean;
    email: string | null;
    banner: { until: string | null; shownAt: string | null; tappedAt: string | null; dismissedAt: string | null };
  }[];
}

/** `GET /admin/campaigns/:id`. */
export interface CampaignDetail extends CampaignsData {
  campaign: CampaignRow;
  results: CampaignResults;
}

/** `POST /admin/campaigns/audience`. */
export interface AudiencePreview {
  matched: number;
  overflow: boolean;
  ceiling: number;
  reach: { push: number; email: number; banner: number };
  sample: { id: string; name: string; email: string | null }[];
}

/** `GET /admin/activity/areas`: where members spend their time. */
export interface AreaFigures {
  days: number;
  members: number;
  areas: { key: string; label: string; screens: string[]; topOf: number; members: number; minutes: number; opens: number }[];
}

export interface Automations {
  settings: {
    enabled: boolean;
    maxPerDay: number;
    activeWithinDays: number;
    defaults: { enabled: boolean; maxPerDay: number; activeWithinDays: number };
  };
  timezone: string;
  links: string[];
  campaignVariables: string[];
  categories: string[];
  automations: AutomationRow[];
  campaigns: CampaignRow[];
}

export interface AutomationPreview {
  key: AutomationKey;
  applies: boolean;
  clock: { zone: string; hour: number; day: string; weekday: number };
  title: string | null;
  message: string | null;
  templateId: string | null;
  link: string | null;
  sent: { status: string; push: string } | null;
}

/** `GET /admin/maintenance` — the switch, the words members see, and who carries on (RULES DV14). */
export interface MaintenanceSettings {
  maintenance: {
    enabled: boolean;
    title: string;
    message: string;
    /** When the team expects to be back; null when nothing was promised. */
    endsAt: string | null;
    startedAt: string | null;
    startedBy: string | null;
  };
  /** Members marked as testers: they use the app through maintenance, with a strip saying it is on. */
  testers: { id: string; name: string; email: string | null; phone: string | null; emailVerified: boolean }[];
  /** Active panel accounts — each can use the app too, signed in with the same email once it is verified there. */
  staffAccounts: number;
}

/** `GET /admin/maintenance/flag` — what the header reads on every page. */
export interface MaintenanceFlag {
  enabled: boolean;
  startedAt: string | null;
  endsAt: string | null;
}

// ─── App-open pop-ups (RULES M14) ──────────────────────────────────────────

export type PopupLayout = 'image' | 'card' | 'fullscreen';
export type PopupState = 'live' | 'scheduled' | 'ended' | 'off' | 'spent';
export type PopupMode = 'single' | 'carousel' | 'rotate';

export interface PopupAudience {
  who: 'everyone' | 'new' | 'existing';
  joinedDays: number | null;
  platform: 'android' | 'ios' | null;
  minVersion: string | null;
  maxVersion: string | null;
  tier: string | null;
  behaviour: CampaignBehaviour | null;
  testersOnly: boolean;
}

export interface PopupFrequency {
  kind: 'every_open' | 'once' | 'daily' | 'cooldown';
  hours: number | null;
  maxViews: number | null;
  stopAfterTap: boolean;
}

export interface PopupDisplay {
  delaySeconds: number;
  closeAfterSeconds: number;
  backdropCloses: boolean;
  allowNeverAgain: boolean;
}

export interface PopupCounters {
  views: number;
  members: number;
  taps: number;
  closes: number;
  never: number;
}

/** One pop-up as the panel reads it, every default filled in. */
export interface PopupRow {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  layout: PopupLayout;
  imageUrl: string | null;
  aspect: string;
  title: string | null;
  message: string | null;
  ctaLabel: string | null;
  dismissLabel: string | null;
  accent: string;
  emoji: string | null;
  sponsor: { on: boolean; name: string | null };
  link: string | null;
  couponCode: string | null;
  startsAt: string | null;
  endsAt: string | null;
  weekdays: number[];
  hours: { from: number; to: number } | null;
  audience: PopupAudience;
  frequency: PopupFrequency;
  display: PopupDisplay;
  maxImpressions: number | null;
  counters: PopupCounters;
  state: PopupState;
  ctr: number | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  last7Days?: { views: number; taps: number };
}

export interface PopupSettings {
  enabled: boolean;
  mode: PopupMode;
  maxPerOpen: number;
  autoAdvanceSeconds: number;
  minMinutesBetween: number;
  resumeAfterMinutes: number;
  newMemberQuietHours: number;
}

export interface PopupOptions {
  layouts: PopupLayout[];
  aspects: string[];
  accents: string[];
  frequencies: PopupFrequency['kind'][];
  modes: PopupMode[];
  links: string[];
  variables: string[];
  areas: { key: string; label: string }[];
  coupons: { code: string; title: string }[];
  storageConfigured: boolean;
}

/** `GET /admin/popups`. */
export interface PopupsData {
  settings: PopupSettings;
  timezone: string;
  /** Live now on the app's clock in show order, and what a member with no history would get on their next open. */
  lineUp: { live: string[]; firstOpen: string[] };
  last7Days: { views: number; taps: number };
  popups: PopupRow[];
  options: PopupOptions;
}

/** `GET /admin/popups/:id`. */
export interface PopupDetail {
  popup: PopupRow;
  settings: PopupSettings;
  timezone: string;
  options: PopupOptions;
  results: {
    days: number;
    window: PopupCounters;
    ctr: number | null;
    byDay: { date: string; views: number; taps: number }[];
    after: { tapped: number; orderedWithin7Days: number; usedCoupon: number };
    recent: {
      member: { id: string; name: string; email: string | null };
      views: number;
      lastShownAt: string | null;
      taps: number;
      neverAt: string | null;
    }[];
  };
}

export interface PopupCheck {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
}

/** `GET /admin/popups/:id/explain`. */
export interface PopupExplain {
  member: { id: string; name: string; email: string | null; platform: string | null; appVersion: string | null; zone: string; localTime: string };
  test: { until: string } | null;
  seen: { views: number; lastShownAt: string | null; taps: number; neverAt: string | null } | null;
  overall: PopupCheck[];
  checks: PopupCheck[];
  wouldShow: boolean;
  note: string;
}

// ─── Product page: banners and questions (RULES R21, R22, D-128) ───────────

export type BannerKind = 'offer' | 'promotion' | 'ad';
/** Where a sponsored product shows (D-130). */
export type AdPlacement = 'shop' | 'browse' | 'search' | 'product';
export type BannerTone = 'brand' | 'accent' | 'success' | 'dark';
export type BannerState = 'live' | 'scheduled' | 'off' | 'ended';

/** One banner on the product pages, as `GET /admin/shop/banners` lists it. */
export interface ProductBanner {
  id: string;
  /** Only the team sees it. */
  name: string;
  kind: BannerKind;
  enabled: boolean;
  state: BannerState;
  priority: number;
  imageUrl: string | null;
  title: string | null;
  subtitle: string | null;
  ctaLabel: string | null;
  couponCode: string | null;
  link: string | null;
  tone: BannerTone;
  /** Aimed at these; all three empty = every product. */
  departments: string[];
  categories: string[];
  items: string[];
  startsAt: string | null;
  endsAt: string | null;
  /** An ad's product (D-130); null on a banner. */
  itemId?: string | null;
  /** Where an ad shows; empty on a banner. */
  placements?: AdPlacement[];
  /** The advertised product as it is now — an ad for one off sale or sold out is not shown. */
  item?: { id: string; title: string; emoji: string | null; image: string | null; active: boolean; inStock: boolean } | null;
  /** Product pages handed the banner. */
  shown: number;
  taps: number;
  /** Taps per page shown, 0–1. */
  tapRate: number;
  createdBy: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface ProductBanners {
  data: ProductBanner[];
  totals: { live: number; offers: number; promotions: number; ads?: number; shown: number; taps: number };
}

export interface ProductBannerResult extends ProductBanners {
  banner: ProductBanner;
}

export type QuestionState = 'pending' | 'answered' | 'rejected';

/** One question in the queue (`GET /admin/shop/questions`). */
export interface ProductQuestion {
  id: string;
  item: { id: string; title: string; emoji: string | null; active: boolean };
  /** Null for a question the team wrote itself. */
  member: ShopMember | null;
  authorName: string;
  question: string;
  status: QuestionState;
  answer: string | null;
  answeredBy: string | null;
  answeredAt: string | null;
  answeredByStaff: string | null;
  askedAt: string;
  updatedAt: string;
}

export interface ProductQuestions {
  total: number;
  offset: number;
  limit: number;
  counts: { pending: number; answered: number; rejected: number };
  data: ProductQuestion[];
}

export interface QuestionAnswerResult {
  id: string;
  answered: true;
  /** The first answer — which published it. */
  first: boolean;
  /** The asker was sent a notification. */
  told: boolean;
}

// ─── Scheduled jobs and the script catalog (spec: cron-jobs §6) ────────────

/** One knob a script takes, as the catalog declares it. The form is drawn from these. */
export interface ScriptParam {
  key: string;
  label: string;
  help?: string;
  type: 'boolean' | 'number' | 'string' | 'enum';
  default?: boolean | number | string;
  /** Defaults to false. */
  required?: boolean;
  /** `number` only. */
  min?: number;
  max?: number;
  /** `string` only; the API's default is 200. */
  maxLength?: number;
  /** `enum` only. */
  options?: { value: string; label: string }[];
}

export type ScriptCategory = 'Economy' | 'Messages' | 'Commerce' | 'Members' | 'Fitness' | 'System';

/**
 * `queued`: started by hand and waiting for the worker to pick it up (swept to
 * `abandoned` after 15 minutes with nobody to run it). `skipped`: a run by
 * hand the worker could not start because the job was already running.
 */
export type CronRunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'timed_out' | 'abandoned' | 'skipped';
export type CronTrigger = 'schedule' | 'manual';

/** Something runnable, registered in the API's code. Admins pick from these; they never write one. */
export interface CronScript {
  key: string;
  label: string;
  description: string;
  category: ScriptCategory;
  /** Moves coins, deletes data or changes config: running or scheduling it needs `jobs.dangerous`. */
  danger: boolean;
  params: ScriptParam[];
  timeoutMs: number;
  /** False for the scripts behind a built-in job: those run on that job only. */
  allowCustomJobs: boolean;
  builtInJobId: string | null;
}

/** A script on a schedule — built in (from the code) or made here. */
export interface CronJob {
  id: string;
  name: string;
  description: string;
  scriptKey: string;
  scriptLabel: string;
  category: ScriptCategory;
  danger: boolean;
  builtIn: boolean;
  /** The row names a script the code no longer has: it never runs until that is fixed. */
  scriptMissing: boolean;
  /** Built-ins in one group run one after another in `order`; custom jobs are null, each its own lane. */
  group: string | null;
  order: number;
  params: Record<string, unknown>;
  /** Five-field cron. */
  schedule: string;
  /** IANA zone the schedule is read in. */
  timezone: string;
  /** "At 00:00", "Every minute". */
  scheduleText: string;
  enabled: boolean;
  nextRunAt: string | null;
  running: boolean;
  runningRunId: string | null;
  lastRun: {
    id: string;
    status: CronRunStatus;
    /** Null when the run row has aged out (30-day TTL) and the job never stamped `lastRunAt`. */
    startedAt: string | null;
    finishedAt: string | null;
    durationMs: number | null;
    error: string | null;
  } | null;
  consecutiveFailures: number;
  skippedCount: number;
  lastSkippedAt: string | null;
  /** What "Reset to default" puts back. Built-ins only. */
  defaults: { schedule: string; timezone: string; params: Record<string, unknown>; scheduleText?: string } | null;
  timeoutMs: number;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

/** One execution of a script, scheduled or manual, with or without a job. */
export interface CronRun {
  id: string;
  jobId: string | null;
  jobName: string | null;
  scriptKey: string;
  scriptLabel: string;
  trigger: CronTrigger;
  actor: string | null;
  params: Record<string, unknown>;
  status: CronRunStatus;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  /** Whatever the script returned (JSON); `{ truncated: true, preview }` past 64 KB. */
  result: unknown;
  error: string | null;
  /** Only on `GET /admin/cron/runs/:runId`. */
  logs?: string[];
  instanceId: string;
}

/** One worker process, from its heartbeat (written every 15s, gone 45s after the last). */
export interface CronWorkerInstance {
  instanceId: string;
  startedAt: string;
  at: string;
  concurrency: number;
  /** Runs it has in hand right now. */
  active: number;
}

/** The separate process that runs the jobs, and the queue it reads (spec: cron-bullmq §4). */
export interface CronWorker {
  /** Any heartbeat alive. */
  online: boolean;
  instances: CronWorkerInstance[];
  /** Null when Redis can't be reached. */
  queue: { waiting: number; active: number; delayed: number; failed: number; schedulers: number } | null;
  redis: 'ok' | 'unreachable' | 'not_configured';
}

/** `GET /admin/cron`. */
export interface CronOverview {
  now: string;
  /** The API process's id. */
  instanceId: string;
  /** Optional only so an API from before the worker still renders. */
  worker?: CronWorker;
  jobs: CronJob[];
  scripts: CronScript[];
}

/** `GET /admin/cron/jobs/:jobId` — the job, its script (null when the code no longer has it) and its latest 50 runs, without logs. */
export interface CronJobDetail {
  job: CronJob;
  script: CronScript | null;
  runs: CronRun[];
}

/** `GET /admin/cron/runs`. */
export interface CronRunList {
  runs: CronRun[];
  total: number;
  page: number;
  pageSize: number;
}

/** `POST /admin/cron/preview` — answered 200 either way. */
export type CronPreview = { valid: true; scheduleText: string; next: string[] } | { valid: false; error: string };
