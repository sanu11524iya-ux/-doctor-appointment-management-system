import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

/** Runs a server action, then reloads the page data and shows a success or error message. */
export function useAction<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>,
  options: { success?: string; onSuccess?: (result: TResult) => void } = {},
) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const call = useServerFn(fn);
  return useMutation({
    mutationFn: (data: TInput) => call({ data }),
    onSuccess: async (result) => {
      await Promise.all([
        router.invalidate(),
        queryClient.invalidateQueries({ queryKey: ["slots"] }),
      ]);
      if (options.success) toast.success(options.success);
      options.onSuccess?.(result);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    },
  });
}
