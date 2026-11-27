import {
  type DefaultError,
  CancelledError,
  type QueryClient,
  type QueryExecuteOptions,
  type QueryKey,
} from "@tanstack/react-query";

export async function loadQuery<
  TQueryFnData,
  TError = DefaultError,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(
  queryClient: QueryClient,
  options: QueryExecuteOptions<
    TQueryFnData,
    TError,
    TData,
    TQueryFnData,
    TQueryKey
  >,
): Promise<TData> {
  try {
    return await queryClient.query(options);
  } catch (error) {
    if (!(error instanceof CancelledError)) {
      throw error;
    }
    return queryClient.query(options);
  }
}
