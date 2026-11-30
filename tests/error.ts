export function testExpectEq(actual: unknown, expected: unknown, label: string): void {
    if (actual !== expected) {
        throw `Got ${String(actual)} expected ${String(expected)}.......${label} ❌`;
    }
}