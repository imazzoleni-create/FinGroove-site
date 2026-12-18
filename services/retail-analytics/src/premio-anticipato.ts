/**
 * Anticipated reward (LoyalPay, ADR-060): who gets the invitation, and how much exposure the programme carries.
 *
 * Two questions, answered on spending data only (a selection for a loyalty benefit, not a creditworthiness assessment):
 *  1. Does the reward change what this card does? Net effect = P(keeps shopping | invited) − P(keeps shopping | not invited),
 *     learnt from a randomised campaign with a control group. It avoids giving the reward to cards that stay anyway.
 *  2. Will the card see the plan through? P(keeps shopping | invited). It avoids cards that take the reward and drift away.
 *
 * The four groups that follow from the two answers:
 *  - persuadibili: positive net effect and likely to complete → invite;
 *  - sicuri: likely to complete but the reward changes nothing → do not invite (the reward would be a gift);
 *  - opportunisti: unlikely to complete → do not invite (the reward would be lost);
 *  - persi: unlikely to complete and no net effect → do not invite.
 *
 * Economics per plan, all configurable (illustrative defaults from the proposal of 10/12/2026): the plan commits a monthly
 * spend for a number of months; the reward costs a share of the committed spend; points paid at entry cover half the cost;
 * the retailer pays a contribution on the spend actually made. A card that slows down sees its plan lengthen: there is no
 * repayment, no direct debit to recover, no penalty. The unrecovered cost of a plan that does not mature is the risk the
 * programme carries, and it is covered by a risk fund sized here.
 *
 * No dependencies. Synthetic data only.
 */
import type { Dataset } from './dataset.ts';
import { buildRows, columns, driftWeek, GROUPS, isTest, predictGbm, trainGbm, weeklySpend, type Row } from './loyalty-v2.ts';

export type Quadrant = 'persuadibili' | 'sicuri' | 'opportunisti' | 'persi';
export const QUADRANT_LABEL: Record<Quadrant, string> = {
  persuadibili: 'Il premio cambia il comportamento e il piano si completa',
  sicuri: 'Resterebbe comunque: il premio sarebbe un regalo',
  opportunisti: 'Rischia di prendere il premio e allontanarsi',
  persi: 'Si allontana in ogni caso',
};

export interface Economics {
  /** Plan length in months. */
  months: number;
  /** Committed monthly spend as a share of the card's usual spend. */
  commitShare: number;
  /** Reward purchase cost as a share of the committed spend (500 € on 18,000 € in the example ≈ 2.78%). */
  rewardCostShare: number;
  /** Share of the reward cost covered at entry by points or Loyalty Plus (250 € on 500 €). */
  entryShare: number;
  /** Retailer contribution on the spend actually made in the plan (2.25%). */
  retailerRate: number;
  /** Retailer gross margin on retained spend. */
  retailerMargin: number;
  /** Share of the committed spend still made by a plan that does not mature (before the card drifts away). */
  partialShare: number;
  /** Risk fund as a multiple of the expected loss. */
  fundMultiple: number;
}
export const DEFAULT_ECONOMICS: Economics = {
  months: 6, commitShare: 0.6, rewardCostShare: 500 / 18000, entryShare: 0.5, retailerRate: 0.0225,
  retailerMargin: 0.22, partialShare: 0.4, fundMultiple: 1.5,
};

export interface Rules {
  /** Minimum probability of completing the plan. */
  minComplete: number;
  /** Minimum net effect of the reward (probability points). */
  minEffect: number;
  /** Largest share of eligible cards invited in one wave. */
  maxShare: number;
  /** Ceiling on the reward cost advanced at the same time, euro (null = none). */
  maxExposureEur: number | null;
}
export const DEFAULT_RULES: Rules = { minComplete: 0.65, minEffect: 0.02, maxShare: 0.2, maxExposureEur: null };

export interface Card {
  household: number;
  /** Usual weekly spend, euro. */
  usualWeeklyEur: number;
  /** P(keeps shopping as usual | invited). */
  complete: number;
  /** Net effect of the invitation on that probability. */
  effect: number;
}

const WEEKS_PER_MONTH = 52 / 12;

/** Per-card plan: committed spend, reward cost, and the two expected margins (programme and retailer). */
export function planOf(c: Card, e: Economics = DEFAULT_ECONOMICS) {
  const committed = c.usualWeeklyEur * WEEKS_PER_MONTH * e.months * e.commitShare;
  const cost = committed * e.rewardCostShare;
  const entry = cost * e.entryShare;
  const spentIfMatures = committed, spentIfNot = committed * e.partialShare;
  const expectedSpent = c.complete * spentIfMatures + (1 - c.complete) * spentIfNot;
  const programme = entry + e.retailerRate * expectedSpent - cost;
  const lossIfNot = Math.max(0, cost - entry - e.retailerRate * spentIfNot);
  // The retailer gains the margin on the spend that the invitation keeps (net effect × usual spend in the plan window)
  // and pays the contribution on all the spend made in the plan.
  const usualInWindow = c.usualWeeklyEur * WEEKS_PER_MONTH * e.months;
  const retailer = c.effect * usualInWindow * e.retailerMargin - e.retailerRate * expectedSpent;
  return { committed, cost, entry, expectedSpent, programme, retailer, expectedLoss: (1 - c.complete) * lossIfNot, lossIfNot };
}

export function quadrantOf(c: Card, r: Rules = DEFAULT_RULES): Quadrant {
  const completes = c.complete >= r.minComplete, moves = c.effect >= r.minEffect;
  return completes ? (moves ? 'persuadibili' : 'sicuri') : (moves ? 'opportunisti' : 'persi');
}

export interface Decision { card: Card; quadrant: Quadrant; invite: boolean; reasons: string[]; plan: ReturnType<typeof planOf> }

/**
 * The selection rule. A card is invited when it is in the persuadable group and both the programme and the retailer
 * expect a positive margin; invited cards are ranked by the sum of the two margins and cut by the wave share and the
 * exposure ceiling. Every decision carries its reasons, in plain words.
 */
export function decide(cards: Card[], r: Rules = DEFAULT_RULES, e: Economics = DEFAULT_ECONOMICS): Decision[] {
  const out: Decision[] = cards.map((card) => {
    const plan = planOf(card, e), quadrant = quadrantOf(card, r), reasons: string[] = [];
    if (card.complete < r.minComplete) reasons.push(`probabilità di completare il piano ${pct(card.complete)} sotto la soglia ${pct(r.minComplete)}`);
    if (card.effect < r.minEffect) reasons.push(`effetto netto del premio ${pts(card.effect)} sotto la soglia ${pts(r.minEffect)}`);
    if (plan.programme < 0) reasons.push('margine atteso del programma negativo');
    if (plan.retailer < 0) reasons.push('valore atteso per l\'insegna negativo');
    return { card, quadrant, invite: reasons.length === 0, reasons, plan };
  });
  const eligible = out.filter((d) => d.invite).sort((a, b) => (b.plan.programme + b.plan.retailer) - (a.plan.programme + a.plan.retailer));
  const cap = Math.floor(cards.length * r.maxShare);
  let exposure = 0, n = 0;
  for (const d of eligible) {
    if (n >= cap) { d.invite = false; d.reasons.push('oltre la quota di inviti dell\'ondata'); continue; }
    if (r.maxExposureEur !== null && exposure + d.plan.cost > r.maxExposureEur) { d.invite = false; d.reasons.push('oltre il tetto di esposizione del programma'); continue; }
    exposure += d.plan.cost; n++;
  }
  for (const d of out) if (d.invite) d.reasons.push('invitato: il premio cambia il comportamento, il piano dovrebbe completarsi, margini positivi');
  return out;
}

/**
 * Exposure of a wave of plans: cost advanced, expected loss, risk fund, a stress case, and the month in which the
 * contributions collected cover the cost advanced (for a plan that matures).
 */
export function exposureOf(decisions: Decision[], e: Economics = DEFAULT_ECONOMICS, stress = 0.3) {
  const inv = decisions.filter((d) => d.invite);
  const advanced = sum(inv.map((d) => d.plan.cost));
  const expectedLoss = sum(inv.map((d) => d.plan.expectedLoss));
  // Stress: the probability of not completing grows by `stress` (relative) for every card.
  const stressedLoss = sum(inv.map((d) => Math.min(1, (1 - d.card.complete) * (1 + stress)) * d.plan.lossIfNot));
  const months = Array.from({ length: e.months * 4 + 1 }, (_, m) => m);
  const covered = months.find((m) => sum(inv.map((d) => d.plan.entry + e.retailerRate * d.plan.committed * Math.min(1, m / e.months))) >= advanced) ?? null;
  return {
    plans: inv.length, advancedEur: round(advanced), averageRewardCostEur: round(advanced / Math.max(1, inv.length)),
    expectedLossEur: round(expectedLoss), riskFundEur: round(expectedLoss * e.fundMultiple), stressedLossEur: round(stressedLoss),
    fundCoversStress: expectedLoss * e.fundMultiple >= stressedLoss,
    expectedProgrammeMarginEur: round(sum(inv.map((d) => d.plan.programme))), expectedRetailerValueEur: round(sum(inv.map((d) => d.plan.retailer))),
    monthCostCovered: covered,
  };
}

/** Monitoring during the plan: progress against the committed spend, and what follows. Never a request to pay. */
export type PlanState = 'in linea' | 'promemoria' | 'piano allungato';
export function watch(progressShare: number, elapsedShare: number): { state: PlanState; action: string } {
  const ratio = elapsedShare <= 0 ? 1 : progressShare / elapsedShare;
  if (ratio >= 0.8) return { state: 'in linea', action: 'nessuna azione' };
  if (ratio >= 0.5) return { state: 'promemoria', action: 'messaggio con l\'avanzamento e un\'offerta sulle categorie abituali' };
  return { state: 'piano allungato', action: 'il piano si allunga al ritmo attuale; nessun nuovo premio finché non matura' };
}

// ---- Validation on synthetic data --------------------------------------------------------------------------------

/**
 * Trains the two models on the randomised campaign (half of the cards received a loyalty voucher in week 14), scores
 * the cards held out, and compares four ways of choosing whom to invite at the same share: at random, by completion
 * only, by net effect only, and with the combined rule. Measured on the held-out cards, with their real outcome.
 */
export function validate(d: Dataset, r: Rules = DEFAULT_RULES, e: Economics = DEFAULT_ECONOMICS) {
  const spend = weeklySpend(d);
  const camp = d.ext.campaigns.find((c) => c.randomised)!;
  const rows: Row[] = buildRows(d, { featStart: 0, featEnd: camp.week, outFrom: 26, outTo: d.weeks }, spend)
    .map((row) => ({ ...row, treated: camp.exposed[row.household]! as 0 | 1, y: (driftWeek(spend, d.weeks, row.household, row.baseline) === null ? 1 : 0) as 0 | 1 }));
  const cols = columns(GROUPS);
  const X = (rs: Row[]) => rs.map((row) => cols.map((j) => row.x[j]!));
  const train = rows.filter((row) => !isTest(row.household)), test = rows.filter((row) => isTest(row.household));
  const gb = { rounds: 80, lr: 0.05, minLeaf: 80, depth: 3 };
  const tr = train.filter((row) => row.treated), ct = train.filter((row) => !row.treated);
  const mt = trainGbm(X(tr), tr.map((row) => row.y), gb), mc = trainGbm(X(ct), ct.map((row) => row.y), gb);
  const mz = trainGbm(X(train), train.map((row) => (row.treated === row.y ? 1 : 0)), gb);
  const cards: Card[] = X(test).map((x, i) => {
    const pt = predictGbm(mt, x), pc = predictGbm(mc, x);
    return { household: test[i]!.household, usualWeeklyEur: test[i]!.baseline / 100, complete: pt, effect: 0.5 * (pt - pc) + 0.5 * (2 * predictGbm(mz, x) - 1) };
  });
  const byHh = new Map(test.map((row) => [row.household, row]));
  const share = r.maxShare, k = Math.floor(cards.length * share);
  const measure = (name: string, chosen: Card[]) => {
    const t = chosen.filter((c) => byHh.get(c.household)!.treated), c0 = chosen.filter((c) => !byHh.get(c.household)!.treated);
    const kept = (cs: Card[]) => cs.reduce((s, c) => s + byHh.get(c.household)!.y, 0) / Math.max(1, cs.length);
    const truth = (f: (h: number) => boolean) => chosen.filter((c) => f(c.household)).length / Math.max(1, chosen.length);
    const realised = chosen.map((c) => ({ ...c, complete: byHh.get(c.household)!.y }));
    return {
      policy: name, invited: chosen.length,
      completionAmongRewarded: round(kept(t), 3),
      lostRewardsPer1000: Math.round((1 - kept(t)) * 1000),
      incrementalKeptPer1000: Math.round((kept(t) - kept(c0)) * 1000),
      persuadableShare: round(truth((h) => !!d.households[h]!.truth.persuadable), 3),
      realisedProgrammeMarginPer1000Eur: Math.round(sum(realised.map((c) => planOf(c, e).programme)) / Math.max(1, chosen.length) * 1000),
    };
  };
  const top = (key: (c: Card) => number) => [...cards].sort((a, b) => key(b) - key(a)).slice(0, k);
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
  const random = cards.map((c) => [rnd(), c] as const).sort((a, b) => a[0] - b[0]).slice(0, k).map((p) => p[1]);
  const decisions = decide(cards, r, e);
  const combined = decisions.filter((x) => x.invite).map((x) => x.card);
  const quadrants = Object.fromEntries((['persuadibili', 'sicuri', 'opportunisti', 'persi'] as Quadrant[]).map((q) => [q, decisions.filter((x) => x.quadrant === q).length]));
  return {
    cards: cards.length, share, quadrants,
    policies: [
      measure('a caso', random),
      measure('solo probabilità di completare', top((c) => c.complete)),
      measure('solo effetto netto', top((c) => c.effect)),
      measure('regola combinata', combined),
    ],
    exposure: exposureOf(decisions, e),
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round = (x: number, dp = 0) => Math.round(x * 10 ** dp) / 10 ** dp;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const pts = (x: number) => `${(x * 100).toFixed(1)} punti`;
