import { PersistenceError } from '../../core/domain/persistence-error';
import { parseCriteriaSnapshot, parseInputSnapshot, parseParametersSnapshot } from './calculation.mapper';

describe('calculation snapshots', () => {
  const obtainedAt = '2026-01-15T00:00:00.000Z';

  it('restaure les dates et les statuts d’un instantané', () => {
    const input = parseInputSnapshot({
      siren: '222222222',
      name: 'Beta Conseil',
      entityId: 'strong',
      revenue: { value: null, origin: null, obtainedAt: null, retrievalStatus: 'MISSING' },
      employeeCount: { value: '8', origin: 'CSV', obtainedAt, retrievalStatus: 'PRESENT' },
      nafCode: { value: '7022Z', origin: 'CSV', obtainedAt, retrievalStatus: 'PRESENT' },
      region: { value: 'Grand Est', origin: 'CSV', obtainedAt, retrievalStatus: 'PRESENT' },
      netIncome: { value: null, origin: null, obtainedAt: null, retrievalStatus: 'UNAVAILABLE' },
    });
    const criteria = parseCriteriaSnapshot([
      {
        criterion: 'NET_INCOME',
        value: null,
        status: 'UNAVAILABLE',
        weight: '10',
        origin: null,
        sourceDate: null,
      },
    ]);
    const parameters = parseParametersSnapshot([
      {
        code: 'REGION',
        weight: '15',
        active: true,
        rule: { type: 'EQUALS', expected: 'Grand Est' },
      },
    ]);

    expect(input.employeeCount.obtainedAt?.toISOString()).toBe(obtainedAt);
    expect(input.netIncome.retrievalStatus).toBe('UNAVAILABLE');
    expect(criteria[0].status).toBe('UNAVAILABLE');
    expect(criteria[0].sourceDate).toBeNull();
    expect(parameters[0].rule).toEqual({ type: 'EQUALS', expected: 'Grand Est' });
  });

  it('refuse un instantané dont un statut est inconnu', () => {
    expect(() =>
      parseCriteriaSnapshot([
        {
          criterion: 'REVENUE',
          value: null,
          status: 'EMPTY',
          weight: '30',
          origin: null,
          sourceDate: null,
        },
      ]),
    ).toThrow(PersistenceError);
  });
});
