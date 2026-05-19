/**
 * Abstraction over system clock so domain logic stays testable.
 */
export interface TimeProvider {
  now(): Date;
}
