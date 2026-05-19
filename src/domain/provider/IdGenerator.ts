/**
 * Abstraction over ID generation so domain logic doesn't depend on crypto details.
 */
export interface IdGenerator {
  generate(): string;
}
