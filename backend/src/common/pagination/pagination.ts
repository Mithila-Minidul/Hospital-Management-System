import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  type PaginationQueryDto,
} from '../dto/pagination-query.dto';

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type PaginatedResult<T> = {
  items: T[];
  meta: PaginationMeta;
};

export type PaginationParams = {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
};

export function getPagination(query: PaginationQueryDto): PaginationParams {
  const page = Math.max(1, Math.floor(query.page || 1));
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(query.pageSize || DEFAULT_PAGE_SIZE)),
  );

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
  };
}

export function buildPaginatedResult<T>(
  items: T[],
  total: number,
  { page, pageSize }: Pick<PaginationParams, 'page' | 'pageSize'>,
): PaginatedResult<T> {
  return {
    items,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}