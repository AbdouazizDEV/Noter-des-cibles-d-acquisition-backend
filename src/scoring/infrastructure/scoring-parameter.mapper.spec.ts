import { Prisma } from '@prisma/client';
import { PersistenceError } from '../../core/domain/persistence-error';
import { toComparisonRule, toRuleConfig, toScoringParameter } from './scoring-parameter.mapper';

describe('scoring parameter mapper', () => {
  it('reconstruit une règle d’intervalle et ses préfixes', () => {
    expect(toComparisonRule('BETWEEN_INCLUSIVE', { min: '500000', max: '2000000' })).toEqual({
      type: 'BETWEEN_INCLUSIVE',
      min: '500000',
      max: '2000000',
    });
    expect(toRuleConfig({ type: 'STARTS_WITH_ANY', prefixes: ['62', '63'] })).toEqual({
      prefixes: ['62', '63'],
    });
  });

  it('relit un paramètre stocké avec un poids normalisé', () => {
    const parameter = toScoringParameter({
      id: '6d0b6b0e-1b1a-4c1a-9c1a-6d0b6b0e1b1a',
      criterion: 'NET_INCOME',
      weight: new Prisma.Decimal('10.00'),
      operator: 'GREATER_THAN',
      ruleConfig: { threshold: '0' },
      active: true,
      configVersion: 2,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-02-01T00:00:00.000Z'),
    });

    expect(parameter.weight).toBe('10');
    expect(parameter.rule).toEqual({ type: 'GREATER_THAN', threshold: '0' });
    expect(parameter.configVersion).toBe(2);
  });

  it('refuse une configuration illisible', () => {
    expect(() => toComparisonRule('EQUALS', { expected: '' })).toThrow(PersistenceError);
    expect(() => toComparisonRule('UNKNOWN', { expected: 'Grand Est' })).toThrow(PersistenceError);
  });
});
