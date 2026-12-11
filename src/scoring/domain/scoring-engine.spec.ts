import { INITIAL_SCORING_PARAMETERS } from './initial-scoring-parameters';
import { scoreTargets } from './scoring-engine';
import { ScoringError } from './scoring-error';
import {
  CriterionCode,
  CriterionDefinition,
  CriterionInput,
  DataOrigin,
  RetrievalStatus,
} from './scoring.types';

const SOURCE_DATE = new Date('2026-01-15T00:00:00.000Z');

function parameters(): CriterionDefinition[] {
  return INITIAL_SCORING_PARAMETERS.map((parameter) => ({
    ...parameter,
    rule:
      parameter.rule.type === 'STARTS_WITH_ANY'
        ? { ...parameter.rule, prefixes: [...parameter.rule.prefixes] }
        : { ...parameter.rule },
  }));
}

function field(
  code: CriterionCode,
  value: string | null,
  retrievalStatus?: RetrievalStatus,
  origin?: DataOrigin | null,
): CriterionInput {
  const status = retrievalStatus ?? (value === null ? 'MISSING' : 'PRESENT');
  const resolvedOrigin = origin === undefined ? (value === null ? null : 'CSV') : origin;
  return {
    code,
    value,
    origin: resolvedOrigin,
    sourceDate: value === null ? null : SOURCE_DATE,
    retrievalStatus: status,
  };
}

function alphaInputs(): CriterionInput[] {
  return [
    field('REVENUE', '1200000'),
    field('EMPLOYEE_COUNT', '12'),
    field('NAF_CODE', '6201Z'),
    field('REGION', 'Grand Est'),
    field('NET_INCOME', '85000'),
  ];
}

describe('scoreTargets', () => {
  it('donne 100 lorsque tous les critères correspondent', () => {
    const result = scoreTargets(alphaInputs(), parameters());

    expect(result.calculable).toBe(true);
    expect(result.score).toBe('100.00');
    expect(result.completeness).toBe('100.00');
    expect(result.matchedWeight).toBe('100');
    expect(result.knownWeight).toBe('100');
    expect(result.unknownWeight).toBe('0');
    expect(result.unavailableWeight).toBe('0');
    expect(result.reason).toBeNull();
    expect(result.evaluatedCriteria.every((criterion) => criterion.status === 'MATCH')).toBe(
      true,
    );
    expect(result.evaluatedCriteria[0]).toMatchObject({
      criterion: 'REVENUE',
      value: '1200000',
      origin: 'CSV',
      sourceDate: SOURCE_DATE,
      weight: '30',
    });
  });

  it('donne 0 lorsque tous les critères connus ne correspondent pas', () => {
    const result = scoreTargets(
      [
        field('REVENUE', '100'),
        field('EMPLOYEE_COUNT', '1'),
        field('NAF_CODE', '7022Z'),
        field('REGION', 'Île-de-France'),
        field('NET_INCOME', '-20000'),
      ],
      parameters(),
    );

    expect(result.score).toBe('0.00');
    expect(result.completeness).toBe('100.00');
    expect(result.matchedWeight).toBe('0');
    expect(result.knownWeight).toBe('100');
    expect(result.evaluatedCriteria.every((criterion) => criterion.status === 'NO_MATCH')).toBe(
      true,
    );
  });

  it('retire les critères inconnus du score et baisse la complétude', () => {
    const result = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', '8'),
        field('NAF_CODE', '7022Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', null),
      ],
      parameters(),
    );

    expect(result.score).toBe('58.33');
    expect(result.completeness).toBe('60.00');
    expect(result.matchedWeight).toBe('35');
    expect(result.knownWeight).toBe('60');
    expect(result.unknownWeight).toBe('40');
    expect(result.unavailableWeight).toBe('0');
    expect(result.evaluatedCriteria.map((criterion) => criterion.status)).toEqual([
      'UNKNOWN',
      'MATCH',
      'NO_MATCH',
      'MATCH',
      'UNKNOWN',
    ]);
  });

  it('signale les critères indisponibles à part des critères inconnus', () => {
    const result = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', '12'),
        field('NAF_CODE', '6201Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', null, 'UNAVAILABLE'),
      ],
      parameters(),
    );

    expect(result.score).toBe('100.00');
    expect(result.completeness).toBe('60.00');
    expect(result.unknownWeight).toBe('30');
    expect(result.unavailableWeight).toBe('10');
    expect(result.evaluatedCriteria.map((criterion) => criterion.status)).toEqual([
      'UNKNOWN',
      'MATCH',
      'MATCH',
      'MATCH',
      'UNAVAILABLE',
    ]);
  });

  it("ne calcule pas de score lorsque aucun critère n'est connu", () => {
    const result = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', null),
        field('NAF_CODE', null),
        field('REGION', null),
        field('NET_INCOME', null, 'UNAVAILABLE'),
      ],
      parameters(),
    );

    expect(result.score).toBeNull();
    expect(result.completeness).toBe('0.00');
    expect(result.calculable).toBe(false);
    expect(result.knownWeight).toBe('0');
    expect(result.unknownWeight).toBe('90');
    expect(result.unavailableWeight).toBe('10');
    expect(result.reason).toBe("Aucun score calculable n'est disponible.");
  });

  it('traite une valeur vide comme inconnue et une valeur hors seuil comme non conforme', () => {
    const unknownRevenue = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', '12'),
        field('NAF_CODE', '6201Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', '85000'),
      ],
      parameters(),
    );
    const rejectedRevenue = scoreTargets(
      [
        field('REVENUE', '100'),
        field('EMPLOYEE_COUNT', '12'),
        field('NAF_CODE', '6201Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', '85000'),
      ],
      parameters(),
    );

    expect(unknownRevenue.evaluatedCriteria[0].status).toBe('UNKNOWN');
    expect(unknownRevenue.score).toBe('100.00');
    expect(unknownRevenue.completeness).toBe('70.00');
    expect(rejectedRevenue.evaluatedCriteria[0].status).toBe('NO_MATCH');
    expect(rejectedRevenue.score).toBe('70.00');
    expect(rejectedRevenue.completeness).toBe('100.00');
  });

  it('inclut les bornes des seuils et exclut les valeurs juste à l’extérieur', () => {
    const cases: Array<[CriterionCode, string, 'MATCH' | 'NO_MATCH']> = [
      ['REVENUE', '500000', 'MATCH'],
      ['REVENUE', '2000000', 'MATCH'],
      ['REVENUE', '499999.99', 'NO_MATCH'],
      ['REVENUE', '2000000.01', 'NO_MATCH'],
      ['EMPLOYEE_COUNT', '5', 'MATCH'],
      ['EMPLOYEE_COUNT', '30', 'MATCH'],
      ['EMPLOYEE_COUNT', '4', 'NO_MATCH'],
      ['EMPLOYEE_COUNT', '31', 'NO_MATCH'],
      ['NET_INCOME', '0', 'NO_MATCH'],
      ['NET_INCOME', '0.01', 'MATCH'],
      ['NET_INCOME', '-1', 'NO_MATCH'],
      ['NAF_CODE', '62', 'MATCH'],
      ['NAF_CODE', '63', 'MATCH'],
      ['NAF_CODE', '6201Z', 'MATCH'],
      ['NAF_CODE', '6312Z', 'MATCH'],
      ['NAF_CODE', '7022Z', 'NO_MATCH'],
      ['NAF_CODE', '61', 'NO_MATCH'],
      ['REGION', 'Grand Est', 'MATCH'],
      ['REGION', ' Grand Est ', 'MATCH'],
      ['REGION', 'grand est', 'NO_MATCH'],
      ['REGION', 'Île-de-France', 'NO_MATCH'],
    ];

    for (const [code, value, expected] of cases) {
      const result = scoreTargets(
        alphaInputs().map((input) => (input.code === code ? field(code, value) : input)),
        parameters(),
      );
      const evaluated = result.evaluatedCriteria.find((criterion) => criterion.criterion === code);
      expect(evaluated?.status).toBe(expected);
    }
  });

  it('applique des poids modifiés sans dépendre des poids initiaux', () => {
    const modified = parameters().map((parameter) =>
      parameter.code === 'EMPLOYEE_COUNT' ? { ...parameter, weight: '40' } : parameter,
    );
    const result = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', '8'),
        field('NAF_CODE', '7022Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', null),
      ],
      modified,
    );

    expect(result.totalWeight).toBe('120');
    expect(result.knownWeight).toBe('80');
    expect(result.matchedWeight).toBe('55');
    expect(result.score).toBe('68.75');
    expect(result.completeness).toBe('66.67');
  });

  it('ignore un critère inactif dans tous les totaux', () => {
    const modified = parameters().map((parameter) =>
      parameter.code === 'NET_INCOME' ? { ...parameter, active: false } : parameter,
    );
    const result = scoreTargets(alphaInputs(), modified);

    expect(result.totalWeight).toBe('90');
    expect(result.score).toBe('100.00');
    expect(result.completeness).toBe('100.00');
    expect(result.evaluatedCriteria.map((criterion) => criterion.criterion)).toEqual([
      'REVENUE',
      'EMPLOYEE_COUNT',
      'NAF_CODE',
      'REGION',
    ]);
  });

  it('évalue une valeur déjà connue même si le statut de récupération est indisponible', () => {
    const result = scoreTargets(
      [
        field('REVENUE', '1200000', 'UNAVAILABLE', 'CSV'),
        field('EMPLOYEE_COUNT', '12'),
        field('NAF_CODE', '6201Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', '85000'),
      ],
      parameters(),
    );

    expect(result.evaluatedCriteria[0].status).toBe('MATCH');
    expect(result.unavailableWeight).toBe('0');
  });

  it('calcule les cinq cibles de démonstration avec les paramètres initiaux', () => {
    const beta = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', '8'),
        field('NAF_CODE', '7022Z'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', null),
      ],
      parameters(),
    );
    const gamma = scoreTargets(
      [
        field('REVENUE', '3500000'),
        field('EMPLOYEE_COUNT', '45'),
        field('NAF_CODE', '6311Z'),
        field('REGION', 'Île-de-France'),
        field('NET_INCOME', '-20000'),
      ],
      parameters(),
    );
    const delta = scoreTargets(
      [
        field('REVENUE', '800000'),
        field('EMPLOYEE_COUNT', null),
        field('NAF_CODE', '6202A'),
        field('REGION', 'Grand Est'),
        field('NET_INCOME', null),
      ],
      parameters(),
    );
    const epsilon = scoreTargets(
      [
        field('REVENUE', null),
        field('EMPLOYEE_COUNT', null),
        field('NAF_CODE', '6312Z'),
        field('REGION', 'Hauts-de-France'),
        field('NET_INCOME', null),
      ],
      parameters(),
    );

    expect(beta).toMatchObject({ score: '58.33', completeness: '60.00' });
    expect(gamma).toMatchObject({ score: '25.00', completeness: '100.00' });
    expect(delta).toMatchObject({ score: '100.00', completeness: '70.00' });
    expect(epsilon).toMatchObject({ score: '62.50', completeness: '40.00' });
  });

  it('refuse un poids négatif et une valeur numérique illisible', () => {
    const negative = parameters().map((parameter) =>
      parameter.code === 'REGION' ? { ...parameter, weight: '-1' } : parameter,
    );
    expect(() => scoreTargets(alphaInputs(), negative)).toThrow(ScoringError);
    expect(() =>
      scoreTargets(
        alphaInputs().map((input) =>
          input.code === 'REVENUE' ? field('REVENUE', 'abc') : input,
        ),
        parameters(),
      ),
    ).toThrow(ScoringError);
  });
});
