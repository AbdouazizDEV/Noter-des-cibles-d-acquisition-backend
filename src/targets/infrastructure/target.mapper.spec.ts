import { Prisma } from '@prisma/client';
import { PersistenceError } from '../../core/domain/persistence-error';
import { FieldValue } from '../domain/target';
import { toTargetCreate } from './target.mapper';

const OBTAINED_AT = new Date('2026-01-15T00:00:00.000Z');

function present(value: string): FieldValue {
  return { value, origin: 'CSV', obtainedAt: OBTAINED_AT, retrievalStatus: 'PRESENT' };
}

describe('target mapper', () => {
  it('conserve l’origine et la date d’une valeur, et n’écrit pas d’origine pour un champ vide', () => {
    const data = toTargetCreate({
      siren: '444444444',
      name: 'Delta Info',
      entityId: 'entity-id',
      revenue: present('800000'),
      employeeCount: {
        value: null,
        origin: 'CSV',
        obtainedAt: OBTAINED_AT,
        retrievalStatus: 'UNAVAILABLE',
      },
      nafCode: present('6202A'),
      region: present('Grand Est'),
      netIncome: { value: ' ', origin: null, obtainedAt: null, retrievalStatus: 'MISSING' },
    });

    expect(data.revenue).toEqual(new Prisma.Decimal('800000'));
    expect(data.revenueOrigin).toBe('CSV');
    expect(data.revenueObtainedAt).toEqual(OBTAINED_AT);
    expect(data.revenueRetrievalStatus).toBe('PRESENT');
    expect(data.employeeCount).toBeNull();
    expect(data.employeeCountOrigin).toBeNull();
    expect(data.employeeCountRetrievalStatus).toBe('UNAVAILABLE');
    expect(data.netIncome).toBeNull();
    expect(data.netIncomeRetrievalStatus).toBe('MISSING');
  });

  it('refuse une valeur présente sans origine', () => {
    expect(() =>
      toTargetCreate({
        siren: '111111111',
        name: 'Alpha',
        entityId: 'entity-id',
        revenue: { value: '1200000', origin: null, obtainedAt: OBTAINED_AT, retrievalStatus: 'PRESENT' },
        employeeCount: present('12'),
        nafCode: present('6201Z'),
        region: present('Grand Est'),
        netIncome: present('85000'),
      }),
    ).toThrow(PersistenceError);
  });
});
