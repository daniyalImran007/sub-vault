import type { useSignIn } from "@clerk/expo";
import { parseAuthError } from "@/lib/auth";

type Finalize = ReturnType<typeof useSignIn>["signIn"]["finalize"];

/** A `signIn` or `signUp` resource. Passed whole: `finalize` must be called as a method. */
interface Finalizable {
  finalize: Finalize;
}

/**
 * Activates the session created by a completed sign-in or sign-up.
 *
 * No navigation happens here on purpose: the root layout guards routes with
 * `Stack.Protected`, so once the session is active Expo Router moves the user
 * out of `(auth)` and into the app by itself.
 *
 * Returns a message to show the user, or undefined on success.
 *
 * Takes the resource, not `resource.finalize`: Clerk's resources are classes
 * with private fields, so a detached method call loses `this` and throws
 * "attempted to use private field on non-instance".
 */
export async function finalizeSession(resource: Finalizable): Promise<string | undefined> {
  let pendingTask: string | undefined;

  const { error } = await resource.finalize({
    navigate: ({ session }) => {
      // A pending task (e.g. an org must be chosen) keeps the session "pending":
      // useAuth() still reports signed-out, so the user would otherwise be stuck.
      if (session?.currentTask) pendingTask = session.currentTask.key;
    },
  });

  if (error) return parseAuthError(error, []).form;
  if (pendingTask) {
    return `Your account needs one more step before you can continue (${pendingTask}). Please contact support.`;
  }
  return undefined;
}
