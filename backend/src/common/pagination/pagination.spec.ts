import type { PaginationQueryDto } from '../dto/pagination-query.dto';
import { buildPaginatedResult, getPagination } from './pagination';

function query(page: number, pageSize: number) {
  return { page, pageSize } as PaginationQueryDto;
}

describe('getPagination', () => {
  it('calculates skip and take', () => {
    expect(getPagination(query(3, 25))).toEqual({
      page: 3,
      pageSize: 25,
      skip: 50,
      take: 25,
    });
  });

  it('clamps out-of-range values', () => {
    expect(getPagination(query(0, 500))).toEqual({
      page: 1,
      pageSize: 100,
      skip: 0,
      take: 100,
    });
  });
});

describe('buildPaginatedResult', () => {
  it('builds the result and meta', () => {
    expect(
      buildPaginatedResult(['patient-1', 'patient-2'], 42, {
        page: 2,
        pageSize: 20,
      }),
    ).toEqual({
      items: ['patient-1', 'patient-2'],
      meta: {
        page: 2,
        pageSize: 20,
        total: 42,
        totalPages: 3,
      },
    });
  });

  it('reports zero pages for an empty result', () => {
    expect(
      buildPaginatedResult([], 0, { page: 1, pageSize: 20 }).meta.totalPages,
    ).toBe(0);
  });
});