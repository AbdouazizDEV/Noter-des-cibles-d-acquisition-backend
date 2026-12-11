import { CriterionDefinition } from './scoring.types';

/**
 * Valeurs initiales du sujet. Le moteur ne les lit pas : elles servent
 * au seed et aux tests, et sont ensuite stockées en base.
 */
export const INITIAL_SCORING_PARAMETERS: readonly CriterionDefinition[] = [
  {
    code: 'REVENUE',
    weight: '30',
    active: true,
    rule: { type: 'BETWEEN_INCLUSIVE', min: '500000', max: '2000000' },
  },
  {
    code: 'EMPLOYEE_COUNT',
    weight: '20',
    active: true,
    rule: { type: 'BETWEEN_INCLUSIVE', min: '5', max: '30' },
  },
  {
    code: 'NAF_CODE',
    weight: '25',
    active: true,
    rule: { type: 'STARTS_WITH_ANY', prefixes: ['62', '63'] },
  },
  {
    code: 'REGION',
    weight: '15',
    active: true,
    rule: { type: 'EQUALS', expected: 'Grand Est' },
  },
  {
    code: 'NET_INCOME',
    weight: '10',
    active: true,
    rule: { type: 'GREATER_THAN', threshold: '0' },
  },
];
