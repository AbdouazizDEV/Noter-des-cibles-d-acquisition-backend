import { CalculationRecord, NewCalculation } from './calculation';

/**
 * Calculations are insert-only. Nothing in this contract can change or delete a stored result.
 */
export abstract class CalculationRepository {
  abstract create(calculation: NewCalculation): Promise<CalculationRecord>;
  abstract findByIdForEntity(id: string, entityId: string): Promise<CalculationRecord | null>;
  /**
   * Returns null when the target does not belong to the entity.
   * An empty array means the target exists and has no calculation yet.
   */
  abstract listForTarget(targetId: string, entityId: string): Promise<CalculationRecord[] | null>;
}
