import { InvalidInputError } from '../../core/domain/domain-error';
import { parseComparisonRule } from './parse-comparison-rule';

describe('parseComparisonRule', () => {
  it('accepte un intervalle et des préfixes', () => {
    expect(parseComparisonRule({ type: 'BETWEEN_INCLUSIVE', min: '500000', max: '2000000' })).toEqual({
      type: 'BETWEEN_INCLUSIVE',
      min: '500000',
      max: '2000000',
    });
    expect(parseComparisonRule({ type: 'STARTS_WITH_ANY', prefixes: ['62', '63'] })).toEqual({
      type: 'STARTS_WITH_ANY',
      prefixes: ['62', '63'],
    });
  });

  it('refuse une règle incomplète', () => {
    expect(() => parseComparisonRule({ type: 'EQUALS' })).toThrow(InvalidInputError);
    expect(() => parseComparisonRule({ type: 'OTHER' })).toThrow(InvalidInputError);
  });
});
