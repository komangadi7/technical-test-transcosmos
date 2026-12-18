/** Metadata pagination yang dikirim bersama data list. */
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export const buildPageMeta = (total: number, page: number, limit: number): PageMeta => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
};

export const toSkip = (page: number, limit: number): number => (page - 1) * limit;

export const paginate = <T>(data: T[], total: number, page: number, limit: number): Paginated<T> => ({
  data,
  meta: buildPageMeta(total, page, limit),
});
