export function testHomeProblem(input: {
  expected: string;
  home: string;
  realHome: string;
}): string | null {
  if (input.expected === input.realHome) {
    return `a test run cannot use the real home ${input.realHome}`;
  }
  if (input.home !== input.expected) {
    return `a test run expected the home ${input.expected}, got ${input.home}`;
  }
  return null;
}
