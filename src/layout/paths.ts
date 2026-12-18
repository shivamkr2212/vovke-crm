const ROOTS = {
  AUTH: '/auth',
  DASHBOARD: '/dashboard',
} as const;

/**
 * Every address in the panel, in one place.
 *
 * The member reads are grouped under one id on purpose: support arrives with
 * an account and then asks six questions of it, so the six are tabs of one
 * page rather than six searches.
 */
export const paths = {
  auth: {
    signIn: `${ROOTS.AUTH}/sign-in`,
  },

  dashboard: {
    root: ROOTS.DASHBOARD,
    /** The people who run VOKVE — admins, managers, agents — and what each did (RULES Z9). */
    staff: {
      root: `${ROOTS.DASHBOARD}/staff`,
      activity: `${ROOTS.DASHBOARD}/staff/activity`,
      detail: (staffId: string) => `${ROOTS.DASHBOARD}/staff/${encodeURIComponent(staffId)}` as const,
    },
    /** One's own password, authenticator and sessions. */
    account: `${ROOTS.DASHBOARD}/account`,
    /** Where a page this person may not open sends them. */
    forbidden: `${ROOTS.DASHBOARD}/forbidden`,
    /** What every page of this panel is for, end to end (`section-guides.ts`). */
    guide: `${ROOTS.DASHBOARD}/guide`,
    /** Growth, use, steps, coins, orders. */
    analytics: `${ROOTS.DASHBOARD}/analytics`,
    /** Campaigns: an audience by behaviour, and a push, email or banner to it (RULES M13). */
    campaigns: {
      root: `${ROOTS.DASHBOARD}/campaigns`,
      new: `${ROOTS.DASHBOARD}/campaigns/new`,
      detail: (id: string) => `${ROOTS.DASHBOARD}/campaigns/${encodeURIComponent(id)}` as const,
    },
    /** App-open pop-ups: the banner in a window over Home as the app opens (RULES M14). */
    popups: {
      root: `${ROOTS.DASHBOARD}/popups`,
      new: `${ROOTS.DASHBOARD}/popups/new`,
      detail: (id: string) => `${ROOTS.DASHBOARD}/popups/${encodeURIComponent(id)}` as const,
    },
    /** The trail across every member: who opened which screen, and when. */
    activity: `${ROOTS.DASHBOARD}/activity`,
    /** Who was signed out, and why (D-146). */
    signOuts: `${ROOTS.DASHBOARD}/sign-outs`,
    /** The fleet's faults, worst first — the list of what to fix next. */
    diagnose: `${ROOTS.DASHBOARD}/diagnose`,
    /** Every knob the step pipeline has (RULES A1–A28). */
    steps: `${ROOTS.DASHBOARD}/steps`,
    users: {
      root: `${ROOTS.DASHBOARD}/users`,
      detail: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}` as const,
      problems: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/problems` as const,
      installs: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/installs` as const,
      health: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/health` as const,
      activity: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/activity` as const,
      logins: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/logins` as const,
      fraud: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/fraud` as const,
      /** Their own goal, zone, notification switches — and what we have told them. */
      config: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/config` as const,
      /** What they have walked, what they hold, what they earned, what they bought. */
      steps: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/steps` as const,
      timeline: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/timeline` as const,
      coins: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/coins` as const,
      badges: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/badges` as const,
      orders: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/orders` as const,
      /** What they are about to buy, and what they saved for later (RULES R14). */
      basket: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/basket` as const,
    },
    /** The review queue, and one account's case file. */
    fraud: {
      root: `${ROOTS.DASHBOARD}/fraud`,
      case: (userId: string) => `${ROOTS.DASHBOARD}/users/${encodeURIComponent(userId)}/fraud` as const,
    },
    /** The order book, and one order in full. */
    orders: `${ROOTS.DASHBOARD}/orders`,
    order: (orderId: string) => `${ROOTS.DASHBOARD}/orders/${encodeURIComponent(orderId)}` as const,
    /** What switching step coins on would cost (D-05). */
    economy: `${ROOTS.DASHBOARD}/economy`,
    /** The shelf: what is on it, and how each thing may be bought. */
    catalogue: `${ROOTS.DASHBOARD}/catalogue`,
    media: `${ROOTS.DASHBOARD}/media`,
    /** One product in full: its fields, its sales, who wants it, what they said. */
    catalogueItem: (itemId: string) => `${ROOTS.DASHBOARD}/catalogue/${encodeURIComponent(itemId)}` as const,
    /**
     * The four shelves and the free text under them. Deliberately not
     * `/catalogue/categories`: a static segment under the catalogue would
     * shadow a product whose slug happened to be `categories`.
     */
    categories: `${ROOTS.DASHBOARD}/categories`,
    /** Campaigns (RULES R16), and what each one has given away. */
    coupons: `${ROOTS.DASHBOARD}/coupons`,
    coupon: (code: string) => `${ROOTS.DASHBOARD}/coupons/${encodeURIComponent(code)}` as const,
    /** Baskets nobody checked out, and what people want that is not in stock. */
    baskets: `${ROOTS.DASHBOARD}/baskets`,
    /** What members wrote on the product pages (RULES R15). */
    reviews: `${ROOTS.DASHBOARD}/reviews`,
    /** Questions members asked on the product pages, and the team's answers (RULES R22). */
    questions: `${ROOTS.DASHBOARD}/questions`,
    /** The app's product page: its parts, their order, the banners on it (RULES R21). */
    productPage: `${ROOTS.DASHBOARD}/product-page`,
    /** The challenge board: what each one pays and what it has paid (RULES C1–C5). */
    challenges: `${ROOTS.DASHBOARD}/challenges`,
    /** The badge shelf, who holds each one and what unlocks it (RULES C7). */
    achievements: `${ROOTS.DASHBOARD}/achievements`,
    /** What the nutrition side is made of, and the targets a member starts with (RULES N4). */
    nutrition: `${ROOTS.DASHBOARD}/nutrition`,
    /** The food library every member searches and quick-adds from (RULES N8). */
    foods: `${ROOTS.DASHBOARD}/foods`,
    /** The gym: exercises, and the workout templates built from them. */
    workouts: `${ROOTS.DASHBOARD}/workouts`,
    /** The diet plan library, days and meals (RULES N10). */
    dietPlans: `${ROOTS.DASHBOARD}/diet-plans`,
    dietPlan: (planId: string) => `${ROOTS.DASHBOARD}/diet-plans/${encodeURIComponent(planId)}` as const,
    /** Telling a segment something. */
    messages: `${ROOTS.DASHBOARD}/messages`,
    /** What the server says on its own, and what the operator scheduled (RULES M11). */
    automations: `${ROOTS.DASHBOARD}/automations`,
    /** The weekly board: the prize ladder and the words about it (RULES §L). */
    leaderboard: `${ROOTS.DASHBOARD}/leaderboard`,
    /** Releases, and the line below which a build is refused (RULES DV12). */
    releases: `${ROOTS.DASHBOARD}/releases`,
    /** How each over-the-air update went, and who is behind (D-131). */
    ota: `${ROOTS.DASHBOARD}/ota`,
    /** The launcher icon phones show: everyday, festive, scheduled (RULES DV13). */
    appIcon: `${ROOTS.DASHBOARD}/app-icon`,
    /** The app's Home screen: which blocks, in what order, under which headings (RULES P23). */
    appHome: `${ROOTS.DASHBOARD}/app-home`,
    /** Maintenance mode: the switch, its words, and the testers who carry on (RULES DV14). */
    maintenance: `${ROOTS.DASHBOARD}/maintenance`,
    /** What the app has told everybody, and what became of it. */
    notifications: `${ROOTS.DASHBOARD}/notifications`,
    /** The support queue, and one conversation in full. */
    support: `${ROOTS.DASHBOARD}/support`,
    ticket: (ticketId: string) => `${ROOTS.DASHBOARD}/support/${encodeURIComponent(ticketId)}` as const,
    /** The help centre's own articles and the app guide (RULES P12). */
    faq: `${ROOTS.DASHBOARD}/faq`,
    /** The quotes and tips the app says in its own voice (BACKEND §6.15). */
    quotes: `${ROOTS.DASHBOARD}/quotes`,
    /** The refer-a-friend card every earning screen carries (BACKEND §6.15). */
    referralCards: `${ROOTS.DASHBOARD}/referral-cards`,
    /** Every other config key, section by section. */
    config: `${ROOTS.DASHBOARD}/config`,
    /** What the server runs on a clock, the scripts it can run, and every run (spec: cron-jobs). */
    jobs: {
      root: `${ROOTS.DASHBOARD}/jobs`,
      job: (jobId: string) => `${ROOTS.DASHBOARD}/jobs/${encodeURIComponent(jobId)}` as const,
      run: (runId: string) => `${ROOTS.DASHBOARD}/jobs/runs/${encodeURIComponent(runId)}` as const,
    },
    /** The support email and numbers, the address, and every public link (RULES P21). */
    contact: `${ROOTS.DASHBOARD}/contact`,
    /** The public website, page by page, its documents, and its contact form's messages (RULES P22). */
    website: {
      root: `${ROOTS.DASHBOARD}/website`,
      page: (key: string) => `${ROOTS.DASHBOARD}/website/pages/${encodeURIComponent(key)}` as const,
      documents: `${ROOTS.DASHBOARD}/website/documents`,
      document: (slug: string) => `${ROOTS.DASHBOARD}/website/documents/${encodeURIComponent(slug)}` as const,
      enquiries: `${ROOTS.DASHBOARD}/website/enquiries`,
      enquiry: (id: string) => `${ROOTS.DASHBOARD}/website/enquiries/${encodeURIComponent(id)}` as const,
      waitlist: `${ROOTS.DASHBOARD}/website/waitlist`,
      waitlistExport: `${ROOTS.DASHBOARD}/website/waitlist/export`,
    },
  },
} as const;
