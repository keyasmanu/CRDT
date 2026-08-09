/**
 * Marker for unimplemented exercises.
 *
 * Every call site is something you are meant to write yourself. Delete the call,
 * write the code, watch the test go green. Underscore-prefixed parameters exist
 * only to satisfy `noUnusedParameters` — drop the underscore as you use them.
 */
export const TODO = (what: string): never => {
  throw new Error(
    `TODO: ${what}
  This is an exercise. Read the comment block above the function, then implement it.
  The tests define the contract — run them and work backwards from the failures.`,
  );
};
