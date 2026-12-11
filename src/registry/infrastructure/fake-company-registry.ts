import { Injectable } from '@nestjs/common';
import { CompanyRegistry } from '../domain/company-registry';
import { RegistryCompany } from '../domain/registry-company';
import { registryProfile } from '../domain/registry-fixture';
import { REGISTRY_TIMEOUT_MS, withRegistryTimeout } from './with-registry-timeout';

@Injectable()
export class FakeCompanyRegistry extends CompanyRegistry {
  lookup(siren: string): Promise<RegistryCompany> {
    return withRegistryTimeout(Promise.resolve(registryProfile(siren)), REGISTRY_TIMEOUT_MS);
  }
}
