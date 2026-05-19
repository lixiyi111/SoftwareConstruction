/**
 * Base error for all domain-level violations.
 *
 * Every DomainError represents a broken business rule —
 * caught by the application layer and translated to user-facing messages.
 */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
