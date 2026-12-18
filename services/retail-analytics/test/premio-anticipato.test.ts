import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/dataset.ts';
import * as P from '../src/premio-anticipato.ts';

describe('Premio anticipato: selezione su due dimensioni ed esposizione (ADR-060)', () => {
  let v: ReturnType<typeof P.validate>;
  before(() => { v = P.validate(generate({ households: 16000, seed: 7 })); });

  it('ritrova l\'esempio della proposta: premio da 500 €, 250 € all\'ingresso, 2,25% su 18.000 € = 155 €', () => {
    const e = { ...P.DEFAULT_ECONOMICS, months: 36, commitShare: 1 };
    const plan = P.planOf({ household: 0, usualWeeklyEur: 500 / (52 / 12), complete: 1, effect: 0 }, e);
    assert.equal(Math.round(plan.committed), 18000);
    assert.equal(Math.round(plan.cost), 500);
    assert.equal(Math.round(plan.programme), 155);
  });

  it('divide le carte nei quattro gruppi e invita solo i persuadibili', () => {
    const cards: P.Card[] = [
      { household: 1, usualWeeklyEur: 90, complete: 0.9, effect: 0.15 },
      { household: 2, usualWeeklyEur: 90, complete: 0.9, effect: 0 },
      { household: 3, usualWeeklyEur: 90, complete: 0.3, effect: 0.15 },
      { household: 4, usualWeeklyEur: 90, complete: 0.3, effect: 0 },
    ];
    const d = P.decide(cards, { ...P.DEFAULT_RULES, maxShare: 1 });
    assert.deepEqual(d.map((x) => x.quadrant), ['persuadibili', 'sicuri', 'opportunisti', 'persi']);
    assert.deepEqual(d.map((x) => x.invite), [true, false, false, false]);
    for (const x of d) assert.ok(x.reasons.length > 0);
  });

  it('rispetta la quota dell\'ondata e il tetto di esposizione', () => {
    const cards = Array.from({ length: 100 }, (_, i) => ({ household: i, usualWeeklyEur: 100, complete: 0.95, effect: 0.2 }));
    assert.equal(P.decide(cards).filter((x) => x.invite).length, 20);
    const cost = P.planOf(cards[0]!).cost;
    assert.equal(P.decide(cards, { ...P.DEFAULT_RULES, maxShare: 1, maxExposureEur: cost * 5.5 }).filter((x) => x.invite).length, 5);
  });

  it('la regola combinata completa più piani del caso e sceglie più persuadibili della sola probabilità di completare', () => {
    const by = Object.fromEntries(v.policies.map((p) => [p.policy, p]));
    assert.ok(by['regola combinata']!.completionAmongRewarded > by['a caso']!.completionAmongRewarded + 0.05);
    assert.ok(by['regola combinata']!.persuadableShare > by['solo probabilità di completare']!.persuadableShare);
    assert.ok(by['regola combinata']!.realisedProgrammeMarginPer1000Eur > by['a caso']!.realisedProgrammeMarginPer1000Eur);
  });

  it('dimensiona il fondo rischi e regge lo scenario di stress', () => {
    const x = v.exposure;
    assert.ok(x.plans > 0 && x.advancedEur > 0);
    assert.ok(x.riskFundEur >= x.expectedLossEur);
    assert.equal(x.fundCoversStress, true);
    assert.ok(x.monthCostCovered !== null);
  });

  it('chi rallenta allunga il piano: nessuna richiesta di pagamento', () => {
    assert.equal(P.watch(0.5, 0.5).state, 'in linea');
    assert.equal(P.watch(0.3, 0.5).state, 'promemoria');
    assert.equal(P.watch(0.1, 0.5).state, 'piano allungato');
    const words = [P.watch(0.1, 0.5).action, P.watch(0.3, 0.5).action, ...Object.values(P.QUADRANT_LABEL)].join(' ');
    assert.doesNotMatch(words, /rata|residuo|addebito|RID|penale|merito|recupero/i);
  });
});
