import { RegistryCompany } from './registry-company';

export abstract class CompanyRegistry {
  abstract lookup(siren: string): Promise<RegistryCompany>;
}
