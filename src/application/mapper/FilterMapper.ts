import { TaskStatus, Priority } from '../../domain/index.js';
import type { TaskFilter, TaskSort, TaskSortField, SortDirection } from '../../domain/aggregate/TaskList.js';
import type { TaskFilterDTO } from '../dto/TaskFilterDTO.js';

/**
 * FilterMapper 职责：DTO 过滤条件 → 领域层过滤条件。
 *
 * 独立的原因：
 * 1. 过滤条件的映射逻辑变化与 Task 映射无关
 * 2. 后续可扩展为支持复杂过滤（多条件组合、全文搜索等）
 * 3. 类型转换集中管理，消除 as 强转
 */
export class FilterMapper {
  private static readonly VALID_SORT_FIELDS: Record<string, TaskSortField> = {
    createdAt: 'createdAt',
    deadline: 'deadline',
    priority: 'priority',
  };

  private static readonly VALID_SORT_DIRECTIONS: Record<string, SortDirection> = {
    asc: 'asc',
    desc: 'desc',
  };

  static toDomainFilter(filter: TaskFilterDTO): {
    filter?: TaskFilter;
    sort?: TaskSort;
  } {
    const domainFilter: TaskFilter = {};
    if (filter.status) {
      domainFilter.status = TaskStatus.fromString(filter.status);
    }
    if (filter.priority) {
      domainFilter.priority = Priority.fromString(filter.priority);
    }

    let sort: TaskSort | undefined;
    if (filter.sortField) {
      const field = FilterMapper.VALID_SORT_FIELDS[filter.sortField];
      if (!field) {
        throw new Error(`Invalid sort field: "${filter.sortField}"`);
      }
      const direction = filter.sortDirection
        ? (FilterMapper.VALID_SORT_DIRECTIONS[filter.sortDirection] ?? 'desc')
        : 'desc';
      sort = { field, direction };
    }

    return {
      filter: Object.keys(domainFilter).length > 0 ? domainFilter : undefined,
      sort,
    };
  }
}
