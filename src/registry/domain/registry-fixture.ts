import { RegistryCompany } from './registry-company';

/**
 * Jeu local du registre. Les SIREN déjà remplis par le CSV sont présents
 * pour que l'appel reste réaliste, sans que l'enrichissement les réécrive.
 */
const FIXTURE: Record<string, { employeeCount: string; netIncome: string }> = {
  '111111111': { employeeCount: '12', netIncome: '85000' },
  '222222222': { employeeCount: '12', netIncome: '50000' },
  '333333333': { employeeCount: '45', netIncome: '-20000' },
  '444444444': { employeeCount: '18', netIncome: '12000' },
  '555555555': { employeeCount: '6', netIncome: '3000' },
};

export function registryProfile(siren: string): RegistryCompany {
  const known = FIXTURE[siren];
  if (known === undefined) {
    return { siren, employeeCount: null, netIncome: null };
  }
  return { siren, employeeCount: known.employeeCount, netIncome: known.netIncome };
}
