/**
 * What every page of this panel is for, in the operator's own words.
 *
 * The panel is a lot of pages, and most of them are a table of figures that
 * only makes sense to somebody who already knows what the server does with
 * them. A caption in the sidebar is not enough to act on: "Campaigns, and
 * what each has given away" says where you are, not what happens if you
 * press the thing. So each page carries its own short guide — what it is,
 * how it is used, what can be changed from it, and what it refuses — and
 * `/dashboard/guide` is the same text end to end, for somebody being handed
 * the panel for the first time.
 *
 * One registry rather than a paragraph per page, for two reasons. The tour
 * has to be readable in one sitting, in the sidebar's own order, which means
 * the text has to exist somewhere other than inside 42 components. And the
 * guide on the page is matched by route, so a page that grows a guide does
 * not have to be edited: `PageHeader` and the member frame look the entry up
 * themselves.
 *
 * Writing one: `careful` is the part worth the effort. Every other field can
 * be worked out by reading the screen for a minute — what cannot is which
 * writes are refused, which cannot be undone, and which figure means
 * something other than it appears to.
 */

import { matchGuide, type GuideIndexEntry } from './guide-match';

export interface SectionGuide {
  /**
   * The route it belongs to. A `:name` segment matches any one segment, so
   * `/dashboard/users/:userId/coins` covers every member's Coins tab.
   */
  pattern: string;
  /** The sidebar group, which is the order the tour reads in. */
  group: string;
  /** What the page is called, matching its own title. */
  title: string;
  /** The question somebody arrives with. One line, in their words. */
  question: string;
  /** What the page is, and where its figures come from. */
  what: string;
  /** How it is used, in the order the steps come in. */
  how: string[];
  /** What can be changed from here. Empty where the page only reads. */
  writes: string[];
  /** What is refused, what cannot be undone, what is easy to misread. */
  careful: string[];
}

/** The sidebar's groups, in its own order — the order the tour reads in. */
export const GUIDE_GROUPS = [
  'Watch',
  'Members',
  'One member',
  'Shop',
  'Fitness & food',
  'Website',
  'System',
  'Team',
  'Decide',
] as const;

export const sectionGuides: SectionGuide[] = [
  // ── Watch ───────────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/analytics',
    group: 'Watch',
    title: 'Analytics',
    question: 'Did it grow, is it being used, and what did that cost us?',
    what:
      'The whole product over a window you choose, bucketed in the admin timezone: members and installs, how many accounts were active, what everybody walked and how much of it the layers verified, coins in and out, orders, and flags raised. Every figure is counted from the server\'s own collections at the moment you load the page — nothing here is cached.',
    how: [
      'Pick the window first. Every panel below re-reads against it, so a figure only means something once you know how many days it covers.',
      'Read the verified share beside the steps rather than the steps alone: steps members claim and steps the server would pay for are two different numbers.',
      'Coins in and coins out are the cost side. Compare them with orders to see whether what was minted is being spent or piling up.',
      'When something looks wrong rather than just low, Diagnose is the page that names the fault; this one only shows the shape of it.',
      'Every tile opens what it counts: Members and Active today open the member list (Active today narrowed to the accounts seen in the last 24 hours, most recent first), the money, steps, coins and flags tiles open the page behind each. A screen or an event in the two ranked lists opens the Activity trail for it, with the members who did it.',
    ],
    writes: [],
    careful: [
      'Active accounts counts accounts that did something in the window, not accounts that exist. A flat line here with members still rising is churn, not a bug.',
      'The window is in the admin timezone, not each member\'s, so a day boundary here is not the day boundary their phone used.',
    ],
  },
  {
    pattern: '/dashboard/diagnose',
    group: 'Watch',
    title: 'Diagnose',
    question: 'What should we fix next?',
    what:
      'Every install asked the same questions this panel asks about one member, and the answers worst first: who has gone quiet, whose step counter the OS killed, which phone makers it happens on, which app builds, and the faults themselves ranked. It is the fleet\'s fault list, not a list of people.',
    how: [
      'Start at the top. The list is already ordered by how much it is costing, so the first row is the next thing to fix.',
      'Open a fault to see which installs it covers, then follow one into that member to see what it did to them.',
      'Check the OEM and build breakdowns before changing anything: a fault concentrated on one manufacturer or one build is a different job from one spread evenly.',
      'Faults about reporting rather than counting are usually answered from a member\'s Config & messages tab — ask their phones to sync, and see whether it arrives.',
    ],
    writes: [],
    careful: [
      'Each read is capped by the server rather than paged, and every panel says what its cap is. A capped list is a sample of the fleet, not all of it.',
      '"Gone quiet" is about reporting, not walking. A phone can be counting perfectly and still be in this list.',
    ],
  },

  // ── Members ─────────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/users',
    group: 'Members',
    title: 'Members',
    question: 'Who is this, and what is wrong for them?',
    what:
      'The way into one account. Search by id, email, phone or part of a name; narrow by state (frozen, unverified, deleting, deleted), trust tier and platform. Opening a row gives you fourteen tabs on that one account, which is where every other answer about a member lives.',
    how: [
      'Search with whatever support was given. A partial name works; an id, email or phone is exact and faster.',
      'Use the state filter to answer "why can they not sign in" before reading anything else — frozen, unverified and deleting each explain it on their own.',
      'The Silenced filter lists the members who switched one notification subject off. It is the drill-down from the consent report on Notifications.',
      'Active lists the accounts seen today, this week or this month — the same heartbeat as the dashboard\'s Active tiles, so the count matches the tile. Sort by Last seen to read it most recent first. Joined lists the accounts created in the last so-many days.',
      'Open the account, then pick the tab that matches the question. Overview first if you do not know yet; it links into the rest.',
      'Every filter is in the URL, so the list you are looking at is a link you can send to whoever has to act on it.',
    ],
    writes: [],
    careful: [
      'Deleted accounts are still listed, because "they say they deleted it and still got an email" is a real question. Read the state column before concluding anything from a row.',
      'Trust tier is the server\'s verdict on an account, not a label anybody set by hand here.',
      'Silenced lists a deliberate refusal, not a default: a preferences row is written at sign-up, so a member who never touched the screen is not in it.',
    ],
  },
  {
    pattern: '/dashboard/sign-outs',
    group: 'Members',
    title: 'Sign-outs',
    question: 'Members say the app signed them out — why?',
    what:
      'Every time a phone stopped being signed in, with the reason (D-146). The server writes one the moment it turns a phone away — a refused refresh, the Sign out button, a password changed on another phone, a removed device, the device limit — and the phone reports what only it can see the next time somebody signs in on it: its Keychain or Keystore failing to read the saved sign-in, the sign-in gone, or a sign-out pressed with no connection. A fresh install of a phone whose old install never signed out is read as the app\'s data having been cleared or the app reinstalled.',
    how: [
      'Start on "Not their choice" — it leaves out the members who pressed Sign out themselves. The By reason list says what is behind most of them; press a reason to list only it.',
      'A member\'s name opens their Sign-ins tab, where the same reasons sit above the sign-ins for that account alone.',
      'Read the label beside the reason: red happened to them (the phone\'s storage, a lost or expired session, a cleared app), amber was ended for safety, blue was done on another phone or account, grey they chose.',
    ],
    writes: [],
    careful: [
      'Nothing before the log went live is in it. A phone that loses its sign-in and is never signed in again never reports it, so the phone-side reasons are a floor, not a count.',
      '"Session unknown to the server" on many members at once means sessions went missing on the server — a database moved or restored without them — not on the phones.',
      'Pressing Sign out with no connection reaches the server only later, from the next session on that phone.',
    ],
  },
  {
    pattern: '/dashboard/activity',
    group: 'Members',
    title: 'Activity trail',
    question: 'How many members opened this screen — and which ones?',
    what:
      'The event trail of every member read together. Pick a window (today, yesterday, the last 7/30/90 days, or two dates), a screen, an event and a platform, and the page counts the members, screen opens, events and visits that match, draws the members a day, and lists either the members — one row each, how often, first and last time — or the matching events themselves, newest first.',
    how: [
      'Pick the window first, then the screen (Home, Shop…) or the event (water logged, order paid…). The pickers list what the window holds, with how many members each.',
      'Read the Members tile for "how many", and the list under it for "which ones". Order it by Most often to find the heaviest users of a screen.',
      'Trail on a row opens that member\'s own Trail tab with the same screen and event, to read what else they did around it.',
      'Switch the list to Events to read the rows themselves with the member beside each.',
    ],
    writes: [],
    careful: [
      'A screen filter matches everything done on that screen, not only opening it. Pick the Screen view event as well to count opens alone.',
      'The trail is only written for members who leave usage analytics on, so these counts can be lower than the dashboard\'s Active tiles, which come from every install\'s heartbeat.',
      'Days are the phone\'s clock in the admin timezone: an event sent late from offline lands on the day it happened. A window is at most 90 days.',
    ],
  },
  {
    pattern: '/dashboard/orders',
    group: 'Members',
    title: 'Orders',
    question: 'What needs packing, what is stuck, and what was put right?',
    what:
      'The order book. Filter by status and by how it was paid — coins, money, or both — and open one to move it along. The four things support does to an order live on the order\'s own page, each with the member\'s copy of it kept readable afterwards.',
    how: [
      'Filter to the status you are working through: unpaid orders are a payments problem, paid ones are a packing queue.',
      'Open an order to advance it, cancel it, refund it, or fix an address somebody read out wrong.',
      'Read the paid-with column before quoting any figure back to a member — a coins-only order has no rupee price to quote.',
      'The order\'s own history at the bottom of its page is the record of everything already done to it, by us or by them.',
    ],
    writes: [
      'Advance an order to its next state',
      'Cancel an order',
      'Refund an order',
      'Correct the delivery address',
    ],
    careful: [
      'An order paid in coins is never shown a rupee figure: its coin figures are the price, and the paise behind them are the till\'s conversion rather than a bill.',
      'Every one of the four verbs is written to the audit log with your note, and the member\'s own Overview tab shows that log.',
    ],
  },
  {
    pattern: '/dashboard/orders/:orderId',
    group: 'Members',
    title: 'One order',
    question: 'What exactly did they buy, and what can I do about it?',
    what:
      'One order in full: every line with its coins and money split, the address as it was at the time, the gateway\'s references, and the order\'s own history. The four support verbs are here rather than in the list, because each needs the order in front of you.',
    how: [
      'Read the lines and the paid-with split first; it decides what you can offer.',
      'Check the history before acting — somebody may already have refunded or re-addressed it.',
      'Use the gateway references when the member\'s bank is involved; they are what a payments query needs.',
      'Advance, cancel, refund or re-address, and say why in the note: the note is what the next person reads.',
    ],
    writes: [
      'Advance, cancel or refund this order',
      'Correct the delivery address',
    ],
    careful: [
      'The address shown is the one captured when the order was placed, not the member\'s current one. Correcting it here changes this order, not their address book.',
      'A refund is a write to the ledger as well as the order. It cannot be taken back from this page.',
    ],
  },
  {
    pattern: '/dashboard/fraud',
    group: 'Members',
    title: 'Fraud queue',
    question: 'Who has something to answer for?',
    what:
      'Flagged accounts worst first, with the coins a confirmation would void shown beside each. The layers have been flagging days since the first snapshot arrived; this is the queue where somebody decides what the flags meant.',
    how: [
      'Work from the top: the order is by what a confirmation is worth, so the costliest case is first.',
      'Open the account\'s Fraud case tab to read the evidence behind the flag before deciding.',
      'Confirm the flag when the evidence holds, which voids the coins it names; dismiss it when it does not.',
      'A flag you dismiss is still on the record, so a pattern across several dismissals is still visible later.',
    ],
    writes: ['Confirm a flag', 'Dismiss a flag'],
    careful: [
      'Confirming voids coins. It is a decision about somebody\'s balance, and the queue puts the amount in front of you for that reason.',
      'A flag is the layers\' suspicion, not a finding. Dismissing one is a normal outcome, not an admission that detection failed.',
    ],
  },

  // ── One member ──────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/users/:userId',
    group: 'One member',
    title: 'Member → Overview',
    question: 'Who is this account, and what has been done to it?',
    what:
      'The profile hub: the account in full, every phone it has been used on, the wallet and orders in a line each, and links into the thirteen tabs beside it. The writes that belong to an account as a whole are here, and so is the audit receipt of everything ever done to it — by an operator or by the member.',
    how: [
      'Read the state line first: frozen, unverified or deleting explains most "it is not working" tickets on its own.',
      'Use the one-line summaries to decide which tab to open rather than reading all fourteen.',
      'Scroll to the trail when somebody asks why something changed; it names who did it and when.',
      'Freeze or put a legal hold on the account only when the case calls for it, and leave a note saying why.',
      'Verify a contact detail when the member cannot — the SMS does not arrive on their carrier, so they can never pass the code and redeeming stays shut.',
    ],
    writes: ['Freeze the account', 'Place a legal hold', 'Verify their phone or email by hand'],
    careful: [
      'Almost everything about a member is read-only here on purpose. The writes that exist are listed above, and each is logged with your note.',
      'Verifying a contact detail unlocks redeeming, payouts and addresses, and there is no route that undoes it. The value is typed back before it will go, and freezing the account is how a verification given in error is answered.',
      'The trail shows the member\'s own actions as well as ours, so a change with no operator beside it was theirs.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/steps',
    group: 'One member',
    title: 'Member → Steps & activity',
    question: 'What have they actually walked, and what did we credit?',
    what:
      'Day by day: steps, verified steps, what was credited, distance, active minutes, calories, workouts, which phone counted it, the layer verdict, and whether the day hit the goal they set. Each day names the source its figure came from — the phone\'s own counter, or the Health Connect app that answered — with what the apps it did not believe wrote beside it.',
    how: [
      'Compare steps with verified steps row by row: the gap is the layers\' doing, and the verdict column says which layer.',
      'Read the source column when the member says the figure is wrong. A watch answering through Health Connect and the phone\'s own counter are different claims about the same day.',
      'Open a day\'s date to see its hours, which is where a single impossible stretch shows up.',
      'The last-steps panel at the bottom is the freshest thing we have, with the phone and the sync behind it.',
    ],
    writes: ['Re-score one day'],
    careful: [
      'The goal each day is measured against is the goal they had that day, not their current one.',
      'A re-score re-runs the layers over one day. It can lower a day as easily as raise it.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/timeline',
    group: 'One member',
    title: 'Member → Day timeline',
    question: 'What did one day look like hour by hour?',
    what:
      'One day of a member\'s walking opened out: the hours, what arrived in each, and which install sent it. It is the page a disputed day ends on, because a day\'s total can look reasonable while the hours behind it cannot.',
    how: [
      'Arrive here from a date on the Steps & activity tab, so the day is the one in question.',
      'Look for the shape rather than the total: a flat day with one enormous hour is the pattern the layers refuse.',
      'Check which install each stretch came from when a member uses more than one phone.',
    ],
    writes: [],
    careful: [
      'Hours are in the member\'s own timezone, which is the clock their phone counted on and not the admin one.',
      'A gap is not necessarily a problem: a phone with the service killed reports its steps in a batch when it comes back.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/coins',
    group: 'One member',
    title: 'Member → Coins',
    question: 'What do they hold, and where did it come from?',
    what:
      'The wallet, the escrow and the daily ceilings, the totals by source, and the append-only ledger with direction and source filters. A goodwill credit or a clawback is made here, as a new row.',
    how: [
      'Read the balance with the ceilings beside it: a member at their daily cap is a different complaint from a member with no coins.',
      'Filter the ledger by source to answer "where did these come from" without reading every row.',
      'Credit or claw back when the case calls for it, and say why — the note is on the row forever.',
    ],
    writes: ['Credit coins as goodwill', 'Claw coins back'],
    careful: [
      'An adjustment is a new ledger row, never an edit: a clawback reads in the member\'s own wallet as a line they can see.',
      'A clawback is refused rather than clamped when the balance will not cover it, and 10,000 coins in one go is the most this panel will decide.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/badges',
    group: 'One member',
    title: 'Member → Badges',
    question: 'Why have I not got that badge?',
    what:
      'The whole shelf with their unlocks on it — locked ones included, because that is the question — what each is worth, whether badge coins are switched on at all, and every challenge period they finished with what it actually paid. A badge can also be granted by hand from here.',
    how: [
      'Find the badge they are asking about on the shelf and read what unlocks it.',
      'Check whether badge coins are switched on before promising a payout: a badge can unlock and pay nothing.',
      'Read the finished challenge periods when the question is about money rather than the badge itself.',
      'Grant one by hand only where the member earned it and something in our pipeline lost it.',
    ],
    writes: ['Grant a badge by hand'],
    careful: [
      'A badge cannot be taken back. That is the rule, not a missing screen, so a grant made in error stays on their shelf.',
      'Granting a badge and paying its coins are separate things; the shelf says what each one is worth.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/orders',
    group: 'One member',
    title: 'Member → Orders',
    question: 'What have they bought, and what happened to it?',
    what:
      'Their order history with totals and a status filter. Each row opens the order in full, which is where the four support verbs are.',
    how: [
      'Filter by status to find the order being asked about.',
      'Open it rather than acting from the list: everything that changes an order needs the order in front of you.',
    ],
    writes: [],
    careful: [
      'Coins-only orders show coin figures and no rupee price. Quoting a rupee figure from somewhere else will not match their screen.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/basket',
    group: 'One member',
    title: 'Member → Basket & saved',
    question: 'Why can they not check out?',
    what:
      'Their basket as it is stored and as they see it, with the quote from the same call their app makes — so the coupon and its problem text are the words on their screen rather than a reconstruction. Saved items are below, and so is what their basket dropped.',
    how: [
      'Read the quote first: the problem text there is what the member is looking at.',
      'Take out a line, take the code off, or empty the basket when that is what unblocks them.',
      'Check the dropped items when they say something vanished — a line pointing at a retired product cannot stay.',
    ],
    writes: ['Remove a basket line', 'Remove the coupon', 'Empty the basket', 'Unsave an item'],
    careful: [
      'Changing somebody\'s basket changes what they see immediately. Say what you are doing before you do it.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/problems',
    group: 'One member',
    title: 'Member → Diagnosis',
    question: 'Why is the app failing this member?',
    what:
      'The same questions Diagnose asks of the fleet, asked of one account: what is wrong on each of their installs, worst first. It is the first tab to open on "it does not work" with nothing more specific attached.',
    how: [
      'Read the faults in order; the first is the one worth answering.',
      'Follow a fault about counting into Installs or Health, and a fault about reporting into Config & messages.',
      'Where the fix is on the phone rather than the server, the fault says which permission or setting it is.',
    ],
    writes: [],
    careful: [
      'A fault here describes an install, not the person. Two phones on one account can disagree completely.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/installs',
    group: 'One member',
    title: 'Member → Installs',
    question: 'Which phones is this account on?',
    what:
      'Every install the account has registered: the device, the build, when it was first and last seen, whether it is counting now, and whether the server has a push token for it. It is also where "is their phone even reporting" is answered.',
    how: [
      'Find the install the member is actually using — last seen is the column that says so.',
      'Check counting and reporting separately: an install can be counting and not reporting, which is the common fault.',
      'Read the build when a fault is known to be fixed in a later one.',
    ],
    writes: [],
    careful: [
      'A push token belongs to the install, not the account: it is cleared from every other account the moment a new one claims it, which is how one phone stops carrying two accounts\' notifications.',
      'An install signed out has no open counting period, so its steps after that point are nobody\'s.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/health',
    group: 'One member',
    title: 'Member → Health',
    question: 'What is their phone letting us see?',
    what:
      'The permissions and platform signals each of their installs reported: notifications, activity recognition, Health Connect, battery optimisation and the rest. It is what turns "the app is broken" into a specific thing the member can change.',
    how: [
      'Read the install the member is using, not the first in the list.',
      'A refused permission is the answer to most "nothing happens" tickets; tell them which switch, in their own settings.',
      'Where Health Connect is involved, check both the read and the write side — they are separate grants.',
    ],
    writes: [],
    careful: [
      'An unknown or unreported permission is not a refusal. It is an install that has not answered yet, and guessing "no" would silence somebody who never said it.',
      'Health Connect here is about steps and distance only. Every vital the member holds — heart rate, blood pressure, weight — is typed in by them; nothing reads those from a device.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/activity',
    group: 'One member',
    title: 'Member → Trail',
    question: 'What has been done to this account, and by whom?',
    what:
      'The audit log for this account end to end: every operator write with its note, and the member\'s own actions beside them. It is the page that answers "who changed this".',
    how: [
      'Search the trail by the time the member says it happened.',
      'Read the actor column: an entry with no operator was the member\'s own doing.',
      'Follow a write to the page that made it when you need the detail rather than the fact.',
    ],
    writes: [],
    careful: [
      'The trail is append-only and the member can see the same log. Anything written here is written for them to read too.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/logins',
    group: 'One member',
    title: 'Member → Sign-ins',
    question: 'Who has been signing in, from where?',
    what:
      'Sign-ins and sessions for the account: when, from which install, and what became of each session. Above them, every sign-out with its reason (D-146): whether they pressed Sign out, something on another phone ended it, the server refused it, or the phone itself lost the saved sign-in. It is where "the app keeps signing me out", account-sharing and "somebody else is in my account" are all answered.',
    how: [
      'Read the sign-outs first when a member says the app signed them out: the reason, the phone and the build are on each row.',
      'Look at the installs behind the sign-ins rather than the count: one account on five phones is the pattern worth noticing.',
      'A session bound to a device that no longer matches is refused by the server, and that refusal is in the sign-outs as "Different device id".',
    ],
    writes: [],
    careful: [
      'Signing somebody out from here ends their session on that phone immediately, including the one they are holding.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/config',
    group: 'One member',
    title: 'Member → Config & messages',
    question: 'What do our settings mean for this member, and what have we told them?',
    what:
      'Their goal and timezone — both editable — the ceiling their trust tier puts on a day, each phone\'s reporting and reachability, their notification switches and quiet hours, and the feed with what became of every push. The two buttons support actually needs are here: ask their phones to sync now, and tell them something.',
    how: [
      'Fix the goal or the timezone when the member\'s days are landing on the wrong date; the timezone is the usual culprit.',
      'Press sync when their steps are not reaching us and you want to know within a minute whether the phone answers.',
      'Send them a message when they need telling something, and read where it went afterwards.',
      'Check their notification switches before promising that a message will ring.',
    ],
    writes: [
      'Change their step goal',
      'Change their timezone',
      'Silence one notification category',
      'Ask their phones to sync now',
      'Send them a message',
    ],
    careful: [
      'A notification switch can be turned off here and not back on. Consent is theirs to give, in the app.',
      'An operator cannot talk past a switch: a message to a member with that category off is written to their notification centre and not pushed, and the answer after sending says so rather than pretending it rang.',
      'There are no per-member config overrides. Everything else about how their steps are handled is the one config on Steps config.',
    ],
  },
  {
    pattern: '/dashboard/users/:userId/fraud',
    group: 'One member',
    title: 'Member → Fraud case',
    question: 'What is the case against this account?',
    what:
      'The flags raised against the account with the evidence behind each, and the coins a confirmation would void. The two verdicts are here, which is where the Fraud queue sends you.',
    how: [
      'Read the evidence before the verdict. Each flag names which layer raised it and on what day.',
      'Cross-check a suspicious day against the Day timeline tab when the evidence is about shape rather than size.',
      'Confirm or dismiss, and leave the note that explains it.',
    ],
    writes: ['Confirm a flag', 'Dismiss a flag'],
    careful: [
      'Confirming voids the coins the flag names, and that is visible to the member in their own wallet.',
      'Freezing the account is a separate decision, made on the Overview tab.',
    ],
  },

  // ── Shop ────────────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/catalogue',
    group: 'Shop',
    title: 'Catalogue',
    question: 'What is on the shelf, and how is it bought?',
    what:
      'The shop\'s own list. List something new, change a price, switch an item between coins-only, money-only and coins-plus-money, set stock, retire it or put it back. Every name opens the product in full.',
    how: [
      'Search or filter to the item, then open it rather than editing from the list where the change needs context.',
      'Set how it is bought before setting a price: the price fields follow from it.',
      'Retire an item to take it off the shelf. Everything that already holds it stays readable.',
      'Stock is edited here and is what the till checks at checkout.',
    ],
    writes: [
      'List a product',
      'Import a spreadsheet of products',
      'Change price or stock',
      'Change how it is bought',
      'Retire or restore a product',
    ],
    careful: [
      'Retiring and deleting are not the same thing. Retiring is reversible; deleting is refused outright for anything an order holds.',
      'A price change applies from now on. Orders already placed keep the price they were placed at.',
      'An import matches products by slug — the ID column, or one made from the name — so the same sheet twice corrects the same products. Press “Check the sheet” first: it says what would change, line by line, and writes nothing.',
      'Pictures come from Images, by name: the images column names them (any folder, no case, the .jpg may be left off), and a row with no images column gets the ones named after its ID — travel-bottle.jpg, travel-bottle-2.jpg. A product that already has photos keeps them when its row leaves the column blank.',
      'Prices in a sheet are rupees. The shelf named in a row has to exist already, or the row is refused with the shelves that do.',
    ],
  },
  {
    pattern: '/dashboard/catalogue/:itemId',
    group: 'Shop',
    title: 'Catalogue → Product',
    question: 'Everything about one product, and what to do with it.',
    what:
      'One product in full: every field it has (photos, colours, key facts, features, specifications), what it has sold in coins and in money, who is waiting for it, what members wrote about it with the delete beside each review, and who changed it last.',
    how: [
      'Edit the fields that are wrong and save; the trail at the bottom records who did it.',
      'Read the waiting list — saves and basket lines — before retiring something: it is the demand that sales figures cannot show.',
      'Take down a review from here when it is abuse rather than a complaint.',
      'Retire the product when it is finished. Delete only a product that never should have existed.',
    ],
    writes: ['Edit any product field', 'Set stock', 'Retire or restore it', 'Delete it', 'Take down a review'],
    careful: [
      'Deleting is refused for anything an order holds, and the refusal says to retire it instead. Where it is allowed, it takes the stock row, basket lines, saves and reviews with it.',
      'Photos are URLs, one per line. There is no upload here to post a file to.',
      'The per-product tables are capped at twenty rows each: they answer a question about the product, and the whole lists live on Orders and Reviews.',
    ],
  },
  {
    pattern: '/dashboard/media',
    group: 'Shop',
    title: 'Images',
    question: 'Where are the product photos, and how does a spreadsheet find them?',
    what:
      'Every picture the shop, foods, diet plans and pop-ups can show, kept in folders and stored in the S3 bucket. Each picture has a name — the one it had on the computer — and that name is what a spreadsheet matches. Names are unique across the whole library, whichever folder a picture is in.',
    how: [
      'Make a folder (shoes, diwali-2026), open it, and upload — single images, or a whole folder from the computer with its folders inside. Dragging onto the page works for both.',
      'Name each picture the way the sheet will say it, or after the product ID: travel-bottle.jpg is the cover, travel-bottle-2.jpg, travel-bottle-3.jpg the rest of the gallery.',
      'Then import the products under Catalogue. The images column is matched by name (no case, the .jpg may be left off); a row with no images column gets the pictures named after its ID.',
      'Select pictures to copy their names for the sheet, move them to another folder, or delete them. Open one to rename it, move it, or replace its picture.',
    ],
    writes: [
      'Upload images or a whole folder',
      'Make or remove an empty folder',
      'Rename, move or replace a picture',
      'Delete pictures',
    ],
    careful: [
      'A name the library already holds is asked about before anything uploads: skip it (the default), or replace the picture behind it. Two files with one name in the same upload are refused — the second one says which it clashes with.',
      'Replacing keeps the name and folder, and moves every product and pop-up showing the old picture to the new one. An order keeps the picture it was placed with.',
      'Renaming changes what a sheet must say, not the link: products already showing a picture keep showing it.',
      'A picture still shown on a product, food, diet plan or pop-up cannot be deleted — it is kept and named. Deleting removes it from the bucket for good.',
      'Product and food photos have to be square: products at least 600 × 600 (1080 × 1080 best), foods at least 300 × 300 (800 × 800 best). The app crops everything else — shelves cut the top and bottom, the product page the sides, foods are circles. A picture of the wrong shape is offered a fix before it goes (white edges, or a centre crop); one too small is refused; a very large one is made smaller on the way.',
      'JPEG, PNG or WebP. Three go up at a time; leaving the page mid-upload stops the rest.',
    ],
  },
  {
    pattern: '/dashboard/categories',
    group: 'Shop',
    title: 'Categories',
    question: 'What is each shelf carrying, and what do people want from it?',
    what:
      'Every shelf with what it holds — items, stock at selling price, units and goods sold — and what people want that is not an order yet, with every subcategory under it. Shelves and subcategories are both yours: add them, rename them, order them, take them off the app.',
    how: [
      'Top to bottom here is left to right in the app. The arrows in the Order column move a shelf one place and renumber the row, so the number beside a shelf is its position — that is what the filter row, the tile grid and the search chips all follow.',
      'The names under a shelf order the same way, and that is the order of its chips.',
      'Read the wanting column beside the selling: it is the one thing sales figures cannot tell you.',
      'Rename, merge or clear a subcategory across every item holding it in one write.',
      'Move items between shelves a hundred at a time when something is filed wrong.',
    ],
    writes: [
      'Add a shelf, rename it or take it off the app',
      'Move a shelf or a subcategory along the order',
      'Rename, merge or clear a subcategory',
      'Move items between shelves in bulk',
    ],
    careful: [
      'A slug cannot be changed once a shelf exists: it is what every item, every filter link and every saved search carries, so re-keying it would file a shelf\'s items under a shelf that is not there. The name is the part a member reads, and that is editable.',
      'Ordering is live on the app\'s next fetch, so a shelf moved to the front is at the front for everyone within the minute. No release.',
      'Deleting a shelf needs somewhere for its items to go, and the panel asks for it — an item on a shelf that does not exist is an item no filter finds.',
      'A bulk move is one write over up to a hundred items. Check the filter before running it.',
    ],
  },
  {
    pattern: '/dashboard/coupons',
    group: 'Shop',
    title: 'Coupons',
    question: 'What are we giving away, and what has it cost?',
    what:
      'Campaigns, the limits that decide what each one costs, and what they have actually given away — summed from the orders\' own snapshots rather than recomputed. Write one in rupees or percent, cap it, limit it per member and overall, open and close it on a date, switch it off, or delete one that never ran.',
    how: [
      'Set the caps and the limits with the discount: an uncapped percentage is the one that gets expensive.',
      'Read state rather than the dates. It is the till\'s own verdict, so "switched off" never reads as "expired".',
      'Open a code to see the per-member counter, which is what the limit is actually held by.',
      'Deactivate a campaign to end it. Deleting is for one that never ran.',
    ],
    writes: ['Create a coupon', 'Edit its limits and window', 'Deactivate it', 'Delete an unused one'],
    careful: [
      'A coupon may be deleted only when nothing ever used it. One that has been redeemed is switched off instead, so every order holding it stays readable.',
      'The given-away figure comes from the orders\' snapshots. It is what was actually discounted, not what the current rules would discount.',
    ],
  },
  {
    pattern: '/dashboard/coupons/:code',
    group: 'Shop',
    title: 'Coupons → one code',
    question: 'Why will this code not work for them?',
    what:
      'What the code does as the till reads it, the per-member counter the limit is actually held by, and every order holding it with the discount as it was placed. The per-member counter is the answer to the question in the title: at the limit is a different problem from expired, and the row says which.',
    how: [
      'Find the member in the usage table. A row marked at-limit is the answer.',
      'Where they are not in the table at all, read the state at the top: expired, scheduled, exhausted and switched off each explain it.',
      'Check whether coupons are on shop-wide; the page says so when they are not.',
    ],
    writes: ['Edit this coupon', 'Deactivate it', 'Delete it if unused'],
    careful: [
      'The per-member counter is incremented under a conditional write at checkout. It is the limit, not a report of it.',
    ],
  },
  {
    pattern: '/dashboard/baskets',
    group: 'Shop',
    title: 'Baskets',
    question: 'What did people nearly buy?',
    what:
      'Baskets nobody checked out, dearest or most recent first at today\'s prices, and which of them cannot check out. Below that, the demand report: saves and basket units beside stock, sorted by the wanting.',
    how: [
      'Sort by value to find the baskets worth chasing, or by recency to find the ones still live.',
      'Read the cannot-check-out column first: those are our fault, not a change of mind.',
      'Use the demand report to decide what to restock — it is the only place wanting is visible.',
    ],
    writes: [],
    careful: [
      'Basket values are at today\'s prices, not the price when the line was added, so a repriced item moves the figure.',
    ],
  },
  {
    pattern: '/dashboard/reviews',
    group: 'Shop',
    title: 'Reviews',
    question: 'What are members saying, and is any of it abuse?',
    what:
      'What members wrote on the product pages, worst first — because a one-star review is either a product problem to fix or a review to take down. Filter by rating, by whether they had bought the item, or by item.',
    how: [
      'Read the one-stars first and decide which kind each is.',
      'Filter to reviews from members who did not buy the item when you suspect abuse.',
      'Take a review down where it is abuse; the item\'s rating recounts at once.',
    ],
    writes: ['Take a review down'],
    careful: [
      'There is no reply and no hide: the API has neither field, so taking it down is the only action, and it is permanent.',
    ],
  },
  {
    pattern: '/dashboard/questions',
    group: 'Shop',
    title: 'Questions',
    question: 'Who is waiting for an answer about a product?',
    what:
      'Questions members asked on the product pages, oldest waiting first. Nothing a member asks is public until it is answered here; answering publishes it under the product and sends the member a notification. The asker sees their own question while it waits.',
    how: [
      'Answer the waiting ones, oldest first. Fix the question’s wording before publishing if it carries a phone or order number.',
      'Don’t publish spam, abuse, or an order problem — the member sees it marked “not published”; point order problems to Support.',
      'Add a Q&A to put a common question on a product before anybody asks it.',
    ],
    writes: ['Answer or change an answer', 'Don’t publish', 'Delete', 'Add a Q&A'],
    careful: [
      'The first answer tells the member; changing it later does not tell them again.',
      'A member may have three questions waiting on one product at once; a fourth is refused until one is answered.',
    ],
  },
  {
    pattern: '/dashboard/product-page',
    group: 'Shop',
    title: 'Product page',
    question: 'What does the app show under a product, and in what order?',
    what:
      'The parts of the app’s product page under the photos, the price and the size picker: offer banners, the details, similar products, reviews, questions, promotion banners, more products for you, recommended for you and recently viewed. Their order, their switches and their headings, the figures they run on, and the banners themselves.',
    how: [
      'Add an offer banner for a deal or a coupon code, a promotion banner for a collection or a festival. With a picture (1200 × 480) the picture is the banner; without one, the title is drawn on a coloured card.',
      'Aim a banner at departments, shelves or products by slug, or leave all three empty for every product. Give it a start and an end for a sale.',
      'Move the parts with the arrows, switch one off, or rename a shelf’s heading, then Save layout.',
      'Read the taps against the times shown to see which banners work.',
    ],
    writes: ['Add, edit, switch off or delete a banner', 'Save the layout', 'Save the figures'],
    careful: [
      'The details (description, features, product information) can be moved but not switched off.',
      'A picture still on a banner cannot be deleted from Images until the banner stops using it.',
      'Similar, more-for-you and recommended never show the same product twice on one page; recently viewed is per member and forgets after the days set here.',
    ],
  },
  {
    pattern: '/dashboard/automations',
    group: 'Shop',
    title: 'Automations',
    question: 'What does the app tell members on its own, and how do I change it?',
    what:
      'Two kinds of message that send themselves. Automations are built in, each with a reason the server checks — morning motivation, the afternoon check-in for members behind on their goal, the goal reached, the Monday summary, the win-back after days of silence, the update notice for an old build, the tip of the day, and a saved reward the wallet now covers. Scheduled messages are yours, written whole and sent on a date or a weekly pattern to a segment.',
    how: [
      'Open an automation with Change it: switch it on or off, set the hour (the member’s own clock) and the days, and write its lines. One line is picked per member per day, in turn.',
      'Use only the {names} shown under each message. Text in [square brackets] is dropped when a value inside it is empty or zero — “Good morning[, {firstName}]”.',
      'Before switching one on, put a member id into Try it on a member and read what they would get from their own figures. Send it to them now sends that one message as a test.',
      'For a festival, a new feature or a weekly reminder, write a campaign on the Campaigns page: scheduled messages live there now, with audiences by behaviour, email and banners.',
      'Read the figures on each card a week later: sent, pushed and opened.',
    ],
    writes: ['Change an automation', 'Put an automation back on its defaults', 'Send a test to one member', 'Change the daily cap or stop everything — campaigns included'],
    careful: [
      'An automation that is on messages everybody it applies to, every day it runs, until it is switched off. The daily cap (most a member gets a day) is the guard — keep it low.',
      'A member who switched Tips & Motivation off in the app gets no motivation or information messages at all, not even a feed row; offers obey Offers & Promotions and updates obey Announcements.',
      'Deleting a scheduled message stops it; what it already sent stays in members’ feeds and on Notifications.',
    ],
  },
  {
    pattern: '/dashboard/campaigns',
    group: 'Shop',
    title: 'Campaigns',
    question: 'How do I reach the members who do something in the app — a discount for the shoppers, a suggestion for the nutrition readers?',
    what:
      'A campaign is an audience, a message and the ways it reaches them. The audience can be who members are (trust, platform, how lately they were here) and what they do in the app: the area they spend most time in (Shop, Nutrition, Workouts…), an area used for so many minutes or times, a screen opened so many times, an event they did and one they never did. It reaches them as a notification, an email, an in-app banner on Home, Shop or Nutrition — or all three — at each member’s own hour, once or on a schedule. A coupon can ride along as {coupon}.',
    how: [
      'Start from the Activity trail’s “Where members spend their time” (each area links here with its audience picked), or from New campaign.',
      'Fill in Who, then press Count them: it shows how many members, how many each channel can reach, and a few names. Nothing is saved by counting.',
      'Write the title and message. For a discount, attach a coupon from Coupons and write {coupon} where the code should appear.',
      'Pick the channels. Email needs the campaign mail service set up on the API and reaches only members who turned on Email Notifications in the app. The banner shows at the top of the screen you pick until it expires, is closed, or the campaign is switched off.',
      'Choose when (every day picks up new members as they qualify) and how often one member may get it — once is right for most offers.',
      'Create it, then Send a test to your own member id to see the notification, the email and the banner yourself before it reaches anyone.',
      'A week later read its results: members reached, notifications opened, emails sent, banner taps, and who ordered or used the coupon within 7 days.',
    ],
    writes: ['Create, change, turn off or delete a campaign', 'Send a test to one member'],
    careful: [
      'A behaviour audience is read from the activity trail: a member with usage analytics off is never in one. That is their consent working.',
      'Notifications obey the member’s subject switch (an offer obeys Offers & Promotions) and the daily cap shared with the automations. Emails obey Email Notifications and every one carries an unsubscribe link; a banner can be closed and never comes back.',
      'The master switch on Automations stops campaigns too. Turning a campaign off takes its banners down at once.',
      'The coupon’s own limits still decide who can use it — a code in a message is not a promise the till keeps if the coupon has ended or run out.',
    ],
  },
  {
    pattern: '/dashboard/popups',
    group: 'Shop',
    title: 'App-open pop-ups',
    question: 'How do I show an offer, a new product or a sponsor’s ad the moment somebody opens the app?',
    what:
      'A pop-up is a window over Home as the app opens: a picture that is the ad, a card with words and a button, or a picture that fills the screen. Each one has its dates, days and hours, who it is for (everyone, new or long-standing members, a phone, an app version, a trust tier, testers only, or what they do in the app), how often one member sees it, and where a tap goes — a screen, a product or a web page. The rules over all of them sit at the top: the master switch, whether several live at once show as a carousel, one, or one per open in turn, the least gap between two windows, and whether a return to the app counts as an open.',
    how: [
      'New pop-up: pick the layout and the picture (upload it from here — 1080 wide, the height of the shape), write the button, choose where a tap goes, then when, who and how often. The phone beside the form draws it as you type.',
      'Leave it off while you work on it, then use “Show it on a phone” on its page with your own email: your next app open shows it, past every rule, and it counts nowhere.',
      'Switch it on. The order on the list is the order they show in; the arrows move one up or to the top.',
      '“On the next app open” shows what a member with no history would get right now. “Would they see it?” on a pop-up’s page lists every rule for one member and which one stops it.',
      'Read its views, taps and tap rate a day, and how many who tapped ordered within 7 days.',
    ],
    writes: [
      'Create, change, copy, reorder, switch or delete a pop-up',
      'Show one on a member’s phone as a test',
      'Change the rules over all pop-ups, or switch them all off',
    ],
    careful: [
      'A view is counted when the pop-up is on the member’s screen, not when the app is told about it, and once per member per half minute — a sold ad’s impression budget is spent on those.',
      'The gap between two windows holds whatever a pop-up’s own frequency says: with a 30-minute gap, “every open” is at most one window every 30 minutes.',
      'A paid ad must be marked Sponsored. Showing other companies’ ads may also need the Play Console “Contains ads” declaration.',
      'Deleting removes its figures for good; switching off keeps them. A picture used by a pop-up cannot be deleted from Images.',
      'The app needs the update with pop-ups (an OTA is enough) before members see any.',
    ],
  },
  {
    pattern: '/dashboard/messages',
    group: 'Shop',
    title: 'Messages',
    question: 'How do I tell a group of members something?',
    what:
      'A broadcast. Pick the filters, read the count the filters produce, then write the words and send. The count goes back with the send, so a segment that has moved since you read it is refused rather than messaged.',
    how: [
      'Build the segment with the filters and read the count before writing anything.',
      'Set Governed by to the switch a member should be able to silence this with. A promotion belongs to offers; left on "the topic decides" it would go out under announcements, which is not what anybody switched off.',
      'Write the message, then send. Nothing is scheduled and nothing is templated: a send is immediate and typed each time.',
      'Check the result afterwards on Notifications, which has the open rate the send itself could not know.',
    ],
    writes: ['Send a broadcast'],
    careful: [
      'A broadcast cannot be unsent. It can be retracted from Notifications, which takes back the rows nobody has opened and says how many it could not touch.',
      'Members with that category switched off get a feed row, not a push. The count includes them; the ringing does not — the consent report on Notifications is where the difference is visible before you send.',
    ],
  },

  // ── Fitness & food ──────────────────────────────────────────────────────
  {
    pattern: '/dashboard/challenges',
    group: 'Fitness & food',
    title: 'Challenges',
    question: 'What is each challenge paying, and what has it paid?',
    what:
      'The challenge board: what each one asks for, what it pays, and what it has actually paid out. Every member is enrolled in every open challenge, so a reward here is a cost across the whole base rather than an opt-in.',
    how: [
      'Read what each asks for beside what it pays: the ratio is what decides the cost.',
      'Compare paid-out with the reward to see which challenges people are actually finishing.',
      'Where a member says a challenge did not pay, their Badges tab has the periods they finished and what each one paid.',
    ],
    writes: [],
    careful: [
      'A challenge\'s definition and its reward cannot be edited here — the API has no route for it, and the seed owns them.',
    ],
  },
  {
    pattern: '/dashboard/achievements',
    group: 'Fitness & food',
    title: 'Achievements',
    question: 'What badges exist, what unlocks them, and who holds them?',
    what:
      'The badge shelf: what each badge stands for, what unlocks it, what it is worth and who holds it. A badge is never taken back, which is the rule the page is designed around.',
    how: [
      'Read what unlocks a badge when a member asks why they have not got it; their own Badges tab shows their side of the same shelf.',
      'Check whether badge coins are switched on before telling anyone a badge pays.',
    ],
    writes: [],
    careful: [
      'Granting a badge is done on the member\'s own Badges tab, and it cannot be undone.',
    ],
  },
  {
    pattern: '/dashboard/workouts',
    group: 'Fitness & food',
    title: 'Workouts',
    question: 'What can members train with?',
    what:
      'The exercise list, and the workout templates built from it. Both are read live by the app, so a change here reaches members without a release — and a workout somebody already finished keeps its own copy of what it was.',
    how: [
      'Edit an exercise when its detail is wrong; every template using it follows.',
      'Build a template out of exercises that already exist rather than duplicating one.',
      'Check what a template contains before changing an exercise it depends on.',
    ],
    writes: ['Add or edit an exercise', 'Add or edit a workout template'],
    careful: [
      'The app reads these live. An edit is visible to members as soon as it saves.',
      'A finished workout keeps its own copy, so changing a template does not rewrite anybody\'s history.',
    ],
  },
  {
    pattern: '/dashboard/nutrition',
    group: 'Fitness & food',
    title: 'Nutrition',
    question: 'What targets does a member start with?',
    what:
      'The defaults the nutrition side runs on: the targets a member gets before they change anything, what members are eating by, and where the food library and the diet plans live.',
    how: [
      'Read the starting targets before answering "why does the app say I should eat this much".',
      'Follow through to Food library or Diet plans for the content itself; this page is the settings and the signposts.',
    ],
    writes: [],
    careful: [
      'These are starting targets. A member who has changed theirs is not running on these numbers.',
    ],
  },
  {
    pattern: '/dashboard/foods',
    group: 'Fitness & food',
    title: 'Food library',
    question: 'What can members search and quick-add?',
    what:
      'Every food in the library members search, browse and quick-add from. A spreadsheet goes in whole, matched by name, which is how a few hundred rows arrive at once.',
    how: [
      'Search before adding: the library is matched by name, and two rows for one food is the usual mistake.',
      'Edit a food when its figures are wrong; members see it immediately.',
      'Import a sheet for bulk work, and read what the match did before accepting it.',
    ],
    writes: ['Add or edit a food', 'Import a spreadsheet'],
    careful: [
      'An import matches by name. Check the matches it proposes, because a wrong match overwrites a food members are already logging.',
    ],
  },
  {
    pattern: '/dashboard/diet-plans',
    group: 'Fitness & food',
    title: 'Diet plans',
    question: 'What plans can a member follow?',
    what:
      'Programmes of days and meals that a member either picks by name or is given. The days run in rotation, so a seven-day plan repeats rather than ending.',
    how: [
      'Open a plan to see its days and the meals in each.',
      'Build the meals out of the food library rather than typing figures in twice.',
      'Check the rotation length: it is how often a member sees the same day again.',
    ],
    writes: ['Add or edit a diet plan, its days and its meals'],
    careful: [
      'Days rotate. A plan with three days is a three-day loop, not a three-day course.',
    ],
  },

  // ── System ──────────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/notifications',
    group: 'System',
    title: 'Notifications',
    question: 'What have we told everybody, and did it arrive?',
    what:
      'Every message the app has sent and what became of each one: read, pushed, held by quiet hours, or feed-only because the member has that category switched off. Broadcasts are here too, with the open rate the send itself could not know — and the consent report, which is the base\'s eight switches counted: who a push on each one reaches, who turned it off, and how many of those were decisions rather than defaults.',
    how: [
      'Read the consent panel before planning a send: it is the only honest answer to "how many people will this actually reach".',
      'Follow "Who" on a switch to the members who silenced it; the Silenced filter on Members is the same list.',
      'Check what a switch governs. One marked "only when a send names it" silences nothing unless the broadcast names it, which is what the Governed by field on Messages is for.',
      'Filter to the message in question and read its outcome column: delivered and read are different answers.',
      'Where it says feed-only, the member silenced that category — that is consent, not a fault.',
      'Retract a broadcast that should not have gone, and read how many rows it could not touch.',
      'Remove a single notification from a feed when it was wrong for one member.',
    ],
    writes: ['Remove a notification from a feed', 'Retract a broadcast'],
    careful: [
      'A push already delivered cannot be unrung. Retracting takes back the rows nobody has opened and cancels a push quiet hours were still holding — the panel says which of the two it was.',
      'Quiet hours hold a push rather than dropping it: a message shown as deferred has not failed, it is waiting.',
      '"Switched off" is a refusal the member made in the app. It can be set from their own tab and never unset — consent is theirs to give — so the report is a thing to plan around, not to change.',
    ],
  },
  {
    pattern: '/dashboard/support',
    group: 'System',
    title: 'Support',
    question: 'Who is waiting for an answer?',
    what:
      'The support queue, longest wait first. "Waiting on us" is read off the thread\'s last message, so it cannot disagree with the conversation. The subject breakdown doubles as the list of help articles worth writing.',
    how: [
      'Work from the top: the order is by how long somebody has been waiting.',
      'Open a ticket to read the thread and reply; the reply and the state change are one write.',
      'Read the subject breakdown when the same question keeps arriving — that is a Help centre article, not a ticket.',
    ],
    writes: [],
    careful: [
      'Waiting-on-us is derived from the thread, not set by hand. If it looks wrong, the last message is why.',
    ],
  },
  {
    pattern: '/dashboard/support/:ticketId',
    group: 'System',
    title: 'Support → one ticket',
    question: 'What did they ask, and what do I say back?',
    what:
      'The whole thread, the phone it was opened from — the first thing support asks and the last thing a member wants to type — their other tickets, and the reply box. Replying tells them through the same path every job uses, and sets the state in the same write.',
    how: [
      'Read the install details before asking the member anything about their phone; they are already here.',
      'Check their other tickets for the same question answered before.',
      'Reply, which also moves the state. Move the state on its own when there is nothing to say.',
    ],
    writes: ['Reply to the ticket', 'Move its state', 'Delete a spam ticket'],
    careful: [
      'A ticket may be deleted only while nobody has answered it. Once we have replied, deleting would take away the member\'s copy of what we told them, so closing it is how a conversation ends.',
      'The reply goes through the same notify() every job uses, so a member with that category off gets it in their notification centre rather than as a push — the answer after sending says where it went.',
      'There is no email or SMS reply. The thread and their notification centre are where it lands.',
    ],
  },
  {
    pattern: '/dashboard/faq',
    group: 'System',
    title: 'Help centre',
    question: 'What can members read for themselves?',
    what:
      'The articles members search and the guide they follow, written here and read by them with no app release. The page also names the shelves with nothing active on them, because a help-page row that opens an empty list is a tile leading nowhere.',
    how: [
      'Each article has two switches: “Showing” puts it in the app’s help centre (and is the off switch for everywhere), and “Also on the website” adds it to vokve.com/faq. Turn the second off for an answer that only makes sense inside the app — App only in the State filter lists them.',
      'Write the article the support queue keeps asking for; the subject breakdown on Support is the list.',
      'File it on a shelf with something else on it, or expect the shelf to read as empty.',
      'Hide an article that is wrong but worth keeping; delete one that should never have existed.',
    ],
    writes: ['Write or edit an article', 'Write or edit a guide chapter', 'Hide one', 'Delete one'],
    careful: [
      'The four shelves are a zod enum the app validates against, like the shop\'s categories, so a fifth is an app release.',
      'The help page\'s own rows are edited as JSON on App config, not here.',
    ],
  },
  {
    pattern: '/dashboard/leaderboard',
    group: 'System',
    title: 'Leaderboard',
    question: 'What does each place win, and who is winning it?',
    what:
      'The weekly country board: the prize ladder, every word the app says about it, what a point is worth, and who is standing in the paid places this week with what each would take if the week closed now. The last closed week is at the foot, with what it actually paid.',
    how: [
      'Read “What the app says” first: it is the server\'s own filling of the copy, so it is exactly what a member will read.',
      'Edit the ladder a rung per line — places | label | coins | perks. It has to start at place 1 and each rung continue where the last ended.',
      'The words take placeholders ({prizes}, {scope}, {stepsPerPoint}…) which the server fills in per reader.',
      'Changing a score weight re-counts each member at their next rollup, so the board holds both for a few hours.',
    ],
    writes: ['Set the prize ladder', 'Write the banner, the note and How it works', 'Set the scoring and the week', 'Put any of it back to the shipped default'],
    careful: [
      'Two rungs over one place is refused, and so is a gap between them: the first would pay whichever rung came first, the second leaves a place winning nothing while the one below it does.',
      'Prizes are step-derived, so nothing is credited while ⚙ coins.steps.enabled is off. The week still closes, the places are still frozen, and the member is still told — the coins simply do not move. The page says so at the top.',
      'A closed week is frozen with the tiers that were in force at close. Changing the ladder never re-pays a week that has already been paid.',
      'Leaderboard coins are exempt from the daily earning ceiling (RULES E8d): a weekly prize is a period reward, not daily earning.',
    ],
  },
  {
    pattern: '/dashboard/app-home',
    group: 'System',
    title: 'App home',
    question: 'What does a member see on the app’s Home screen, and in what order?',
    what:
      'Home’s blocks top to bottom: today’s steps, the three figures, Saving for, the 7-day chart, the shortcuts, Your challenges, Recommended food, Water, Recommended products, the leaderboard place and the motivation line. The greeting, the step-counting prompt, the campaign banner and the invite cards always sit where they are and are not on this list.',
    how: [
      'Move a block with the arrows, switch one off, and press Save layout — the whole list is saved at once. The phone on the right shows the order before you save.',
      'The four shelves — Your challenges, Recommended food, Recommended products and the leaderboard — take a heading of their own. Leave it empty for the default.',
      'Recommended products are picked per member by the shop’s rules (what they buy from, what their coins cover, deals, featured) and Recommended food by the gap in their day, only foods that suit their diet. Their weights are under App config → commerce.recommend and nutrition.recommend.',
      '“Back to default” puts the layout the app ships with back, and Home then follows the code’s order from there on.',
    ],
    writes: ['Change Home’s order, switches and headings', 'Put Home back to the default layout'],
    careful: [
      'This is every member’s Home at once. A block switched off is gone for everybody the next time they open the app.',
      'A shelf with nothing in it for a member is left out on that phone by itself — no running challenge, no picks, or the day’s calories already met — so an empty shelf on one phone is not a fault.',
      'Phones on an app version from before this page draw the old Home whatever is saved here; the layout reaches them with the update.',
    ],
  },
  {
    pattern: '/dashboard/referral-cards',
    group: 'System',
    title: 'Invite cards',
    question: 'What is the app asking members to do about referrals?',
    what:
      'The refer-a-friend card the app draws on every screen that earns coins — home, wallet, shop, challenges, nutrition, the checkup, water, the streak, step analytics and the account menu. The heading, the pitch, the button, the colour, the glyph and which screens carry it at all live here, so a campaign reaches members without an app release.',
    how: [
      'Read the panel at the top first: it says which card each screen is drawing today, because a screen with several live cards rotates them a day at a time and nobody can work that out from a list.',
      'Write {coins} in the words where the reward belongs. The server fills it in from what it is actually paying per referral.',
      'Order decides the rotation. Hide a card to take it out of it and keep it; delete it when the campaign is over.',
    ],
    writes: ['Write or edit a card', 'Hide one', 'Reorder the rotation', 'Delete one'],
    careful: [
      'The reward is deliberately not a field. A figure typed here would keep being right only until somebody changed ⚙ coins.referral, and the card is a promise — so {coins} and {friendCoins} are filled by the server instead.',
      'A screen with nothing live draws no card at all. That is how the invite is switched off in one place without touching the rest, and the page counts those screens so it is not a surprise.',
      'The screens are a closed list: each one is a spot built for the card in the app, so a new placement is an app release.',
      'A card an operator has rewritten is left alone by the next deploy’s re-seed. One still carrying the shipped wording is kept current by it.',
    ],
  },
  {
    pattern: '/dashboard/quotes',
    group: 'System',
    title: 'Quotes & tips',
    question: 'What does the app say in its own voice?',
    what:
      'Every encouraging line in the app: the home screen\'s quote card, the tip under the water log, the note at the foot of the reminder plan, the advice on the two vital screens. One per screen per day, in rotation, and changing one reaches members without an app release.',
    how: [
      'Read the panel at the top first: it says which line each screen is showing today, because the rotation is a function of the day and nobody can work it out from a list.',
      'Write one line at a time, or paste a list for one screen — one quote per row.',
      'Order decides the rotation. Hide a line to take it out of it and keep it.',
    ],
    writes: ['Write or edit a line', 'Paste a list of lines', 'Hide one', 'Delete one'],
    careful: [
      'A screen with nothing in rotation draws no card at all. That is correct behaviour, and the page counts those screens so it is not a surprise.',
      'The screens are a closed list: each one is a card built for it in the app, so a new place for a quote is an app release.',
      'A heading is only drawn by the reminder and vital cards. On the quote cards the line is the whole thing.',
    ],
  },
  // ── Website ─────────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/website',
    group: 'Website',
    title: 'Website',
    question: 'What does vokve.com say, and who changed it last?',
    what:
      'Every page of the public website — the header and footer (with the search-engine settings), Home (with How it works, Features, Challenges, Fair play), Coming soon (the launch countdown, the waitlist form and the features on the way), Festive looks (New Year, Holi, Eid, Diwali… by date), Banners (the strip above the header, home cards, the corner popup), About, FAQ, Contact, the legal hub, Delete your account, the licences and the invite-link page — and whether each still says what the site shipped with. The website reads all of it from the API, so a save here is a change on the site with no deploy.',
    how: [
      'Press Edit on a page to open its form. Each section of the page is a fold; open the one you came for.',
      'The contact details, store links and social profiles are not here: they are on Contact & links, and every page fills them in.',
      'The FAQ’s questions are the Help centre’s articles, and the home page’s challenge board is the live list from Challenges — change them there. An article switched to “app only” in the Help centre stays off the website.',
      '“Refresh the website now” asks the site to re-read every page, for after a deploy or when a change has not shown.',
      'Festive looks follow their calendar by themselves, India time — a look starts at midnight on its first day. To try one out now, pick it in “Show a look right now” (everyone sees it), then empty that box again.',
      'A banner with dates starts and stops by itself. Banners and greetings can say “Only during” a festival, so they come and go with its look.',
      'Search engines: Header, footer & SEO › Search engines holds the Google and Bing verification codes, the share picture, and the switch that keeps the whole site out of search results. Each page also has its own share picture and “Keep out of search results”.',
    ],
    writes: ['Ask the website to refresh'],
    careful: [
      'A save shows on the site at once only when the API’s SITE_REVALIDATE_URL and SITE_REVALIDATE_SECRET are set; otherwise within the hour. The banner says which.',
      '“Needs fixing” means a saved page no longer fits its shape after an update — the site is showing the shipped copy until it is saved again.',
    ],
  },
  {
    pattern: '/dashboard/website/pages/:key',
    group: 'Website',
    title: 'Website page',
    question: 'How do I change what this page of the website says?',
    what:
      'The page’s every word, as a form: one fold per section, a box per line, a list with add / move / remove where the page has a list, a switch where a section can be left out. The form is drawn from the shape the API checks, so it offers nothing the website could not draw.',
    how: [
      'Change what you need, then Save and publish. Nothing is written before that, and Discard throws away what you typed since the last save.',
      'Write a token instead of a figure that lives elsewhere: {{graceDays}}, {{coinValue}}, {{challengeCount}}, {{email}}, {{phone}}… The Tokens card lists them with what each says today; click one to copy it.',
      'Text may carry two marks: **bold** and [a link](/privacy). Nothing else is formatting — no HTML.',
      'Icons are picked from the list the website can draw. Questions on the home page are picked from the Help centre, in the order you pick them.',
      'On Home, “Sections and their order” moves the sections below the hero and switches any of them off. A hidden section’s links leave the header menu, the footer and the announcement bar with it; Download can move but not be hidden, because “Get the app” points at it.',
      'History lists every save; Restore makes an old one live again as a new save. “Back to the shipped copy” returns to the words the site shipped with.',
      'A picture box takes a link: copy it from Images and paste it — a small preview shows beside the box. Share pictures look best at 1200 × 630.',
      'Festive looks: each calendar row is a festival and its first and last day, India time; when two rows overlap, the higher one wins. Holi, Eid and Diwali follow the moon — check their dates each year.',
      'Banners: “Where” picks the strip above the header, a card on Home or the corner popup. Give a banner a first and last day to have it start and stop by itself, a “Count down to” day for a live countdown, and “Only during” to tie it to a festival. Changing a banner’s words shows it again to visitors who had closed it.',
    ],
    writes: ['Save a page (live at once)', 'Restore an earlier version', 'Go back to the shipped copy'],
    careful: [
      'Saving publishes. There is no draft — read it back on the website after saving (View on the website).',
      'If somebody else saved the page after you opened it, your save is refused rather than overwriting theirs. Reload, then make your change again.',
      'A box in red is one the website could not draw: an empty title, a link that is not a path or a web address, a token nobody fills ({{grceDays}}). Nothing is saved until all are fixed.',
    ],
  },
  {
    pattern: '/dashboard/website/documents',
    group: 'Website',
    title: 'Documents',
    question: 'Where are the Privacy Policy and the terms, and how do I add another policy?',
    what:
      'Every text page the website serves at its own address: the five it shipped with (privacy, terms, coins & fair play, refunds, shipping) and any written here since. Each has its version, its dates, its sections, and how the legal hub lists it.',
    how: [
      'Press Edit to change one. Its form has the title, the version and dates, “The short version” highlights, and the sections, each made of paragraphs, lists, callouts, tables and definitions.',
      'To add one, give it a title and an address (cookie-policy → vokve.com/cookie-policy). It starts hidden; switch “Published” on and save when it is ready.',
      'Start from a copy of another document when the new one is a variation of it (a revised policy to publish later).',
    ],
    writes: ['Create a document', 'Edit, hide or publish one', 'Delete one written here'],
    careful: [
      'The Privacy Policy and the terms are linked from the app and the store listings: they cannot be hidden or deleted.',
      'The five shipped documents cannot be deleted, only hidden — and put back to their shipped words.',
      'Move “Last updated” when the meaning of a policy changes, not for a typo: it is the date readers are told.',
    ],
  },
  {
    pattern: '/dashboard/website/documents/:slug',
    group: 'Website',
    title: 'Document',
    question: 'How do I change this policy?',
    what: 'One document, as a form: its title and dates, the short version, each section and its blocks, and how the legal hub lists it.',
    how: [
      'Each section has an anchor id (it becomes vokve.com/privacy#your-choices) — keep it when you only change the words, so old links still land.',
      'A block’s Kind switches between paragraph, list, callout, table and definitions; the words come across where they fit.',
      'Save and publish puts it live at once; History keeps every save.',
    ],
    writes: ['Save a document', 'Restore an earlier version', 'Back to the shipped words', 'Delete one written here'],
    careful: [
      'A document written here and deleted answers “not found” from that moment; its last words stay in History.',
      'The policies are drafts written from what the app does. Have them read by a lawyer before relying on them.',
    ],
  },
  {
    pattern: '/dashboard/website/enquiries',
    group: 'Website',
    title: 'Enquiries',
    question: 'Who wrote to us from the website, and is anybody waiting?',
    what:
      'Messages sent from the contact form on vokve.com/contact: name, email, optional phone, what it is about, and the message. Where the email belongs to a member, the row says so. These are not support tickets — most senders do not have the app.',
    how: [
      '“Waiting” shows new and being-handled messages, newest first. Open one to read it, answer it, and close it.',
      'Search by name, email or words in the message; Show switches to answered, closed or spam.',
    ],
    writes: [],
    careful: [
      'Nothing is emailed to the team when a message arrives — this page is the inbox. The support mailbox shares its daily sending limit with sign-in codes, and a burst of spam must not cost a member their code.',
      'The form limits each visitor to a few messages an hour and each email address to five a day, and quietly drops anything a bot fills in.',
    ],
  },
  {
    pattern: '/dashboard/website/enquiries/:enquiryId',
    group: 'Website',
    title: 'Enquiry',
    question: 'What does this person want, and what did we tell them?',
    what:
      'One message from the contact form: what they wrote, who they are (with their account, if they have one), every answer given, the team’s own note, and anything else they sent from the same address.',
    how: [
      'Answer by email from here: it goes as plain text, starting with their name, signed with the company name, with their message quoted, and their reply comes back to the support address.',
      'If you answered some other way — a call, the support mailbox — choose “Write down an answer given elsewhere”, so it shows as handled.',
      'Set the state (being handled, closed, spam) and keep a note for the team; the note is never sent.',
    ],
    writes: ['Email an answer', 'Log an answer given elsewhere', 'Change the state or the note', 'Delete the message'],
    careful: [
      'Sending needs email set up on the API; without it only logging is offered.',
      'Delete removes their words and every answer for good — for spam, or when somebody asks to be forgotten.',
    ],
  },
  {
    pattern: '/dashboard/website/waitlist',
    group: 'Website',
    title: 'Waitlist',
    question: 'Who wants to hear the day the app is out?',
    what:
      'Everybody who left their email in the “Notify me” form on vokve.com/coming-soon or the home page: their address, the name and phone they gave (if they did), where they joined from, and whether the address is already a member’s.',
    how: [
      'Search by email or name; filter by the phone they named.',
      'On launch day, press “Download as a sheet” and send one email to the list from the mailbox you send marketing from.',
      'The form’s words, the launch day (its countdown) and whether the “how many are waiting” line shows are on Website › Pages › Coming soon.',
    ],
    writes: ['Take somebody off the list'],
    careful: [
      'Nothing is emailed when somebody joins, and nothing is sent from here — the support mailbox shares its daily limit with sign-in codes.',
      'Joining twice with one address keeps one row. The form limits each visitor to a few tries an hour and quietly drops what a bot fills in.',
      'Take somebody off when they ask; the row goes for good and the log keeps only that a row was removed.',
    ],
  },
  {
    pattern: '/dashboard/contact',
    group: 'System',
    title: 'Contact & links',
    question: 'How do members reach us, and where do our links go?',
    what:
      'The support email, phone and WhatsApp numbers, support hours, the company’s name and address, the Grievance Officer, the privacy, terms and licence links, the invite-link address, the store links and the social profiles. The app’s Help and About screens, the invite links members share and the public website all read these live.',
    how: [
      'Change a box and press Save on its group. Only what you changed is saved.',
      'Type numbers the way you read them — “98765 43210” or “+91 98765-43210” both become +919876543210. Links typed without https:// get it added.',
      'Empty a box that says it may be empty to take that thing off the app and the website — the phone number, WhatsApp, a social profile, the tracking link.',
      '“Default” puts a box back to what the code ships, and it then follows the code from there on.',
    ],
    writes: ['Change a contact detail or a link', 'Put one back to its default'],
    careful: [
      'These reach every member and every visitor at once. A wrong number is a wrong number on every phone, so read it back after saving.',
      'The app shows a change the next time the screen opens. The website shows it at once when its refresh hook is set up (SITE_REVALIDATE_URL on the API), otherwise within the hour.',
      'The privacy-policy link is the one Google checks for Health Connect: it must open a real page.',
      'A box in red still points at vokve.app, a domain the company never owned. Put it back to the default (vokve.com) or type the right one.',
    ],
  },
  {
    pattern: '/dashboard/config',
    group: 'System',
    title: 'App config',
    question: 'Where is every other setting?',
    what:
      'Every knob the server holds that is not on a page of its own, section by section: what is in force, what the code ships as the default, and the way back to it. One row per key.',
    how: [
      'Find the section, then the key. Each row shows the live value beside the shipped one.',
      'Change the value and save. A changed key can be put back to the shipped default from the same row.',
      'A list is edited as a list — copy the shipped one beside it and change what you need. `coins.historyFilters` is the one worth knowing: it is which sources the coin history offers as filter chips, in that order, and one of steps, workout, streak, challenge, referral, purchase, refund. Taking one off the list takes the chip off the app; its coins still show under "All", because the filtering is the server\'s either way.',
      'Read the error when a write is refused: the real sentence is in it, naming the fields that clashed.',
    ],
    writes: ['Set any config key', 'Put a key back to its shipped default'],
    careful: [
      'The API refuses an unknown path, a value of the wrong kind, and anything the cross-field validator rejects — before it is written. A refusal is the server protecting itself, not a panel bug.',
      'These settings reach every member. There is no per-member override anywhere in this panel.',
    ],
  },
  {
    pattern: '/dashboard/jobs',
    group: 'System',
    title: 'Scheduled jobs',
    question: 'What does the server do on its own clock, and did the last run work?',
    what:
      'Every job the server runs on a schedule, built in or made here, with when it runs next and how its last run went. The Scripts tab is everything the server knows how to run, and Run history is every run, scheduled or started by hand. Scripts are written in the API\'s code; this page picks them, schedules them and runs them, and never takes code.',
    how: [
      'Check the Worker tile first. Jobs run in a separate worker process, not in the API; when it is offline a red banner says so and nothing scheduled runs until it is started again (pm2 start vokve-worker).',
      'Then read the jobs list. A red row has failed the last time or more; the badge says how many times in a row. "History" shows each run, and opening a run shows what it returned, its error and its log.',
      'Change a built-in job\'s schedule, time zone or settings with "Edit". "Reset to default" in the same dialog puts back what the code ships.',
      'To run something on a new schedule, open Scripts, pick one and press "Schedule this". The preview under the schedule shows the next five runs before anything is saved.',
      '"Run now" puts a run in the queue for the worker, shown as "queued" until the worker starts it. It does not move the next scheduled run, and the page refreshes itself while it waits and runs.',
    ],
    writes: [
      'Pause or resume a job',
      'Change a job\'s schedule, time zone and settings',
      'Put a built-in job back to its default',
      'Create and delete jobs of your own',
      'Run a job or a script now',
    ],
    careful: [
      'Scripts marked "moves money or data" expire coins, delete accounts or change config. Running, scheduling, editing or resuming one needs the extra "dangerous scripts" permission, and running one by hand asks you to type its key first.',
      'A run that is still going or queued is never started a second time: "Run now" is refused, and a scheduled run that comes round meanwhile is skipped and counted.',
      'If the API can\'t reach the job queue (Redis), "Run now" is refused and nothing is started; a warning above the tiles says so.',
      'Built-in jobs cannot be deleted or renamed, only paused, rescheduled or reset. The jobs in one group (daily, hourly) run one after another in their order, so warnings go out before the expiry that follows them.',
      'If the worker was down when a job was due, it runs once when the worker is back, not once for every run it missed.',
      'Run history is kept for 30 days.',
    ],
  },
  {
    pattern: '/dashboard/jobs/:jobId',
    group: 'System',
    title: 'Scheduled job',
    question: 'How has this job been running, and what does it do?',
    what: 'One job: its script, schedule, settings and lock, and its last 50 runs, newest first.',
    how: [
      'Read the runs top down. Open one to see what it returned, its error and its log.',
      'Pause, edit, reset or run it from the buttons at the top.',
    ],
    writes: ['Pause or resume it', 'Change its schedule and settings', 'Reset a built-in job', 'Delete a job made here', 'Run it now'],
    careful: [
      'Deleting a job keeps its runs in the history; the job itself cannot be brought back. Deleting one that moves money or data needs the "dangerous scripts" permission.',
      'A job whose script is missing from the code never runs. Delete it, or deploy the code that has the script again.',
    ],
  },
  {
    pattern: '/dashboard/jobs/runs/:runId',
    group: 'System',
    title: 'Job run',
    question: 'What did this run do, and why did it fail?',
    what: 'One run of a script: who or what started it, the settings it ran with, what it returned, its error and the last 200 lines it logged.',
    how: ['Read the error first, then the log from the bottom up. The page refreshes itself while the run is queued or running.'],
    writes: [],
    careful: [
      '"Timed out" means the run was given up on after its time limit. The script is asked to stop, but work it had already done stays done.',
      '"Queued" means it is waiting for the worker to pick it up. One still queued after 15 minutes is marked abandoned, with "No worker picked it up".',
      '"Skipped" means the worker did not start this run because the job was already running. Nothing ran.',
      '"Abandoned" means the worker running it stopped (a restart or a crash) before it finished, or no worker ever picked it up. What it got done before that is not undone.',
    ],
  },

  // ── Decide ──────────────────────────────────────────────────────────────
  {
    pattern: '/dashboard/steps',
    group: 'Decide',
    title: 'Steps config',
    question: 'How is everyone\'s walking handled?',
    what:
      'Every knob the step pipeline has, grouped: what the phone is told to count, how long a day stays sendable and when the server chases it, the goal range, what makes a day verified, what the layers refuse, where steps may come from, the rate and the caps, the trust tiers, and where the diagnosis draws its lines. Each field sits next to the value the code ships.',
    how: [
      'Find the group your question belongs to rather than scrolling the whole spec.',
      'Compare the live value with the shipped one before changing it; a field that already differs was changed by somebody for a reason.',
      'Change only what you touched and save — the form sends a patch of exactly that, so two operators editing two sections cannot overwrite each other.',
      'Put a field back to the shipped value from its own row when a change did not help.',
    ],
    writes: ['Set any step config key', 'Put one back to its shipped default'],
    careful: [
      'These change how every member\'s steps are counted, verified and paid. A tightened threshold applies to days still open to re-scoring, not only to tomorrow.',
      'A refused write says which fields clashed, in the server\'s own words — a source cap above the daily cap, for instance.',
    ],
  },
  {
    pattern: '/dashboard/economy',
    group: 'Decide',
    title: 'Step economy',
    question: 'Should step coins be switched on?',
    what:
      'The shadow figure: what today\'s rate would have held if steps were paying, and how much of what members walked the layers actually verified. Nothing here is live spending — it is the cost of a decision that has not been made.',
    how: [
      'Read the verified share first and judge it against roughly 0.65. Below that, the pipeline is refusing more than it should.',
      'Read the shadow cost beside it: that is what the current rate would have minted.',
      'Change the rate on Steps config, then come back and read what it would have cost.',
    ],
    writes: [],
    careful: [
      'These are shadow figures, not a ledger. No coins were minted by anything on this page.',
    ],
  },
  {
    pattern: '/dashboard/releases',
    group: 'Decide',
    title: 'Releases',
    question: 'Which build is the store serving, and which are refused?',
    what:
      'The builds the server knows about and the line below which one is refused. Recording a release is a knock; raising the minimum is a wall, and the two are separate decisions on purpose.',
    how: [
      'Record the release first, with its version and build, so the server knows it exists.',
      'Raise the minimum only once the new build is actually available to members, because everything below it is refused outright.',
      'Mark a build blocked when it must not be used at all, which is narrower than raising the floor.',
    ],
    writes: ['Record a release', 'Set the minimum version', 'Block a build'],
    careful: [
      'Raising the minimum stops every older build working. A member who cannot update is a member who cannot use the app.',
      'The endpoint a blocked build calls to find out what to tell its member is deliberately exempt from the gate — so a wall still has a message behind it.',
    ],
  },
  {
    pattern: '/dashboard/ota',
    group: 'Decide',
    title: 'OTA updates',
    question: 'Did the update we sent reach the phones, and who is still on an old one?',
    what:
      'Every over-the-air update sent with hot-updater deploy, beside what phones reported about it: how many downloaded it, how many are running it, how many crashed on it and went back to the one before, and why downloads failed. The figures are Hot Updater\'s own, read from its Firebase project; the list of members comes from this server, because every request says which update the app is running.',
    how: [
      'Start with the platform cards: the newest update for Android and iOS, and how many phones that checked in are on it, on an older one, or still on the build from the store.',
      'Read the updates table for the one you just sent. Downloads that never become applies are phones that have it but have not reopened the app yet; crashes that rolled back are the number that decides whether to switch an update off.',
      'Open a member from the list below to see their phone. Members appear there by the bundle their app last told this server it runs.',
    ],
    writes: [],
    careful: [
      'This page only reads. Sending, switching off or rolling back an update is done with the hot-updater command on a developer\'s machine, or its console.',
      'A phone downloads an update in the background and only starts running it when the app is opened again (or after ten minutes away), so "downloaded" runs ahead of "running" for a while after every send.',
      'Hot Updater counts installations, not members. Its figures are for phones that checked for updates in the window; the member list is for phones that called this server in it — the two can differ by a few.',
      'Behind is measured against the newest update for the platform. Once an older store build is still in use, its phones can only take updates made for that build and show as behind although they are as new as they can be.',
    ],
  },
  {
    pattern: '/dashboard/app-icon',
    group: 'Decide',
    title: 'App icon',
    question: 'Which icon is on members\' home screens, and when does it change?',
    what:
      'The everyday launcher icon, the festive ones, and the windows that switch a festive icon on and off by themselves. Every icon is inside the app, so this only chooses among the ones a build carries.',
    how: [
      'Pick the everyday icon. It shows whenever nothing festive is on, and to members who turned festive icons off.',
      'For a festival, add a window to the schedule — open it a day early, because a phone only learns of it when it is opened.',
      'Switch a festive icon on by hand only for something unplanned; it stays until switched off and wins over the schedule.',
    ],
    writes: ['Set the everyday icon', 'Switch a festive icon on or off', 'Schedule a festive window', 'Remove a window'],
    careful: [
      'iOS shows the member an alert of its own each time the icon changes, so do not flip it back and forth.',
      'Android changes the icon when the member leaves the app, and some launchers take a moment to redraw it.',
      'A new icon needs new art and a new build before it can be chosen here.',
    ],
  },
  {
    pattern: '/dashboard/maintenance',
    group: 'Decide',
    title: 'Maintenance',
    question: 'Is the app open to members right now, and who can still get in?',
    what:
      'One switch that takes the app down for members while the team works on it. Every member sees the maintenance screen, in the words written here; testers and staff keep using the app, with a strip at the top that says maintenance is on.',
    how: [
      'Add the testers first — by email, phone or member id — so somebody can check the app while it is down. Panel accounts get in too, when they sign in to the app with the same email, verified there.',
      'Turn it on with a title, a message and, if you can promise one, the time you expect to be back.',
      'Turn it off when the work is done. Phones on the maintenance screen notice within half a minute and open by themselves.',
    ],
    writes: ['Turn maintenance on or off', 'Reword the maintenance screen', 'Add or remove a tester'],
    careful: [
      'Every member is stopped the moment it is on, mid-purchase included — nothing they send is taken until it is off. Steps keep counting on the phone and sync afterwards.',
      'A signed-out tester gets in through “Team sign-in” on the maintenance screen. New accounts cannot be made while it is on.',
      'An app build from before this page existed shows members an error rather than the maintenance screen.',
    ],
  },
  // ── Team (RULES Z9) ──────────────────────────────────────────────────────
  {
    pattern: '/dashboard/staff',
    group: 'Team',
    title: 'Staff',
    question: 'Who can sign in to this panel, and what may each of them do?',
    what:
      'Every admin, manager and agent, with their role, their manager, their status and how many permissions they hold right now. An admin sees everybody; a manager sees themselves and their own agents.',
    how: [
      'Admins create managers and give each one the permissions their work needs — start from a preset and adjust.',
      'Managers create their own agents, and can give them only what they hold themselves.',
      'The new person gets a temporary password, shown once: hand it over privately. Their first sign-in makes them choose their own password and set up an authenticator app.',
    ],
    writes: ['Create an admin, manager or agent'],
    careful: [
      'An agent never holds more than their manager does right now. Take a permission off a manager and their agents lose it in the same moment.',
      'Switching a manager off blocks every agent under them until they are moved or the manager is back.',
      'Hiding a menu item is only a courtesy: the API checks the permission on every request.',
    ],
  },
  {
    pattern: '/dashboard/staff/:staffId',
    group: 'Team',
    title: 'Staff member',
    question: "What can this person do, and how do I change it or take it away?",
    what:
      'One account: role, manager, status, the permissions in force (and any dormant ones their manager no longer holds), their team if they manage one, where they are signed in, and their recent activity.',
    how: [
      'Tick or untick permissions and save. Only what their manager holds can be ticked for an agent.',
      'Suspend to stop them at once — every browser they are signed in on is signed out.',
      'Reset their password or authenticator when they lose it; they set a new one at next sign-in.',
      'Admins can move an agent to another manager, or promote and demote.',
    ],
    writes: ['Edit name and permissions', 'Suspend or reactivate', 'Reset password', 'Reset authenticator', 'Sign out everywhere', 'Move to another manager', 'Change role', 'Delete'],
    careful: [
      'Nobody can suspend, delete or demote themselves, and the last active admin cannot be removed.',
      'A manager with agents cannot be demoted or deleted until the agents are moved.',
      'Moving an agent drops whatever the new manager does not hold.',
    ],
  },
  {
    pattern: '/dashboard/staff/activity',
    group: 'Team',
    title: 'Activity log',
    question: 'Who did what, and when?',
    what:
      'Every request on the admin surface — page views, changes, refusals — and every sign-in, written by the API before it answers. Admins see everybody; managers see themselves and their agents.',
    how: [
      'Filter by person, role, kind (changes, views, sign-ins) or refusals only.',
      'A red row was refused or failed; its code says why (PERMISSION_DENIED names the permission that was missing).',
    ],
    writes: [],
    careful: [
      'Passwords, codes and keys are never recorded — they show as [redacted].',
      'Views are kept six months; changes and sign-ins two years.',
    ],
  },
  {
    pattern: '/dashboard/account',
    group: 'Team',
    title: 'My account',
    question: 'How do I change my password or sign out a browser I left signed in?',
    what: 'Your own account: role, manager, the permissions you hold, where you are signed in, and what you have done.',
    how: [
      'Change your password: every other browser is signed out.',
      'Sign out a session you do not recognise, then change your password.',
      'New phone for your authenticator? Ask whoever manages you to reset it.',
    ],
    writes: ['Change password', 'Sign out another browser'],
    careful: ['Your permissions are set by whoever manages you; ask them, not support, if you need more.'],
  },
];

/**
 * The guide for a route, or null where there is none. The matching itself is
 * in `guide-match.ts`, which the browser loads without this file's text.
 */
export function guideFor(pathname: string | null | undefined): SectionGuide | null {
  return matchGuide(sectionGuides, pathname);
}

/**
 * Just the route and the one-line question, per page — what the folded card
 * shows. The dashboard layout hands this to the browser; the rest of a guide
 * is loaded the first time somebody presses Read.
 */
export function guideIndex(): GuideIndexEntry[] {
  return sectionGuides.map(({ pattern, question }) => ({ pattern, question }));
}

/** The whole tour, in the sidebar's order — what `/dashboard/guide` reads. */
export function guidesByGroup(): { group: string; guides: SectionGuide[] }[] {
  return GUIDE_GROUPS.map(group => ({
    group,
    guides: sectionGuides.filter(guide => guide.group === group),
  })).filter(entry => entry.guides.length > 0);
}
