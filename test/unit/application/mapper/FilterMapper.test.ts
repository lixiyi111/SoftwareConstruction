/**
 * FilterMapper — DTO filter/sort → domain filter/sort mapping tests.
 *
 * Covers:
 * 1. Empty filter → undefined
 * 2. Status filter conversion
 * 3. Priority filter conversion
 * 4. Combined filters
 * 5. Sort field + direction mapping
 * 6. Invalid input rejection
 * 7. Unknown sort field rejection (OCP improvement over old as-cast)
 */
import { describe, it, expect } from 'vitest';
import { FilterMapper } from '../../../../src/application/index.js';

describe('FilterMapper.toDomainFilter', () => {
  it('should return undefined filter and sort when DTO is empty', () => {
    const result = FilterMapper.toDomainFilter({});

    expect(result.filter).toBeUndefined();
    expect(result.sort).toBeUndefined();
  });

  it('should map status string to domain TaskStatus', () => {
    const result = FilterMapper.toDomainFilter({ status: 'in_progress' });

    expect(result.filter?.status?.value).toBe('in_progress');
  });

  it('should map priority string to domain Priority', () => {
    const result = FilterMapper.toDomainFilter({ priority: 'high' });

    expect(result.filter?.priority?.value).toBe('high');
  });

  it('should combine status and priority filters', () => {
    const result = FilterMapper.toDomainFilter({ status: 'todo', priority: 'low' });

    expect(result.filter?.status?.value).toBe('todo');
    expect(result.filter?.priority?.value).toBe('low');
  });

  it('should map sort field and default direction to desc', () => {
    const result = FilterMapper.toDomainFilter({ sortField: 'createdAt' });

    expect(result.sort?.field).toBe('createdAt');
    expect(result.sort?.direction).toBe('desc');
  });

  it('should map explicit sort direction', () => {
    const result = FilterMapper.toDomainFilter({
      sortField: 'priority',
      sortDirection: 'asc',
    });

    expect(result.sort?.field).toBe('priority');
    expect(result.sort?.direction).toBe('asc');
  });

  it('should accept deadline as sort field', () => {
    const result = FilterMapper.toDomainFilter({ sortField: 'deadline' });

    expect(result.sort?.field).toBe('deadline');
  });

  it('should throw for invalid status string', () => {
    expect(() => FilterMapper.toDomainFilter({ status: 'invalid_status' })).toThrow();
  });

  it('should throw for invalid priority string', () => {
    expect(() => FilterMapper.toDomainFilter({ priority: 'urgent' })).toThrow();
  });

  it('should throw for unknown sort field (OCP guard)', () => {
    expect(() =>
      FilterMapper.toDomainFilter({ sortField: 'unknown_field' }),
    ).toThrow('Invalid sort field');
  });
});
