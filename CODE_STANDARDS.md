# Professional Code Standards

## Requirements

- **Ask questions; never assume:** If requirements, behavior, design decisions, or acceptance criteria are unclear, ask for clarification before proceeding.
- Do not invent missing requirements or choose a significant implementation approach without explicit direction.
- Become an expert on this repository: understand its structure, conventions, runtime behavior, and intended architecture before changing it.

## Priority A1

- **Security:** Protect against injection, unauthorized access, unsafe input, secrets exposure, and sensitive-data leakage.
- **Performance:** Use efficient algorithms and avoid unnecessary work, allocations, blocking operations, and repeated calculations.
- Measure and optimize real bottlenecks; do not guess or prematurely optimize.

## Maintainable Code

- **DRY:** Reuse real shared behavior. Avoid unnecessary duplication, but do not create abstractions for two unrelated pieces of code.
- **Good variable names:** Use clear, precise names that describe meaning and state. Avoid vague names such as `data`, `temp`, or `info`.
- **Readable method names:** Name methods for their action and responsibility, such as `calculateDamage` or `loadPlayerProfile`.
- **No `as` casting:** Never use casting with `as`. Use proper typing, guards, parsing, and validation instead.
- **No comments:** Use clear names and structure instead of comments. Documentation is allowed only when code cannot explain a necessary public contract or non-obvious system constraint.
- **Small files:** Keep files focused and reasonably sized. Split unrelated responsibilities into cohesive modules.
- **Small methods:** Each method should perform one clear task and remain easy to read end-to-end.
- **Pride in craftsmanship:** Deliver code we are proud of with clear organization, clear responsibility boundaries, and maintainable design.
- We want to write code we can be proud of.

## Control Flow

- Never write a one-line `if` statement.
- Always use braces for `if`, `else`, `for`, `while`, and `switch` bodies.
- Be smart about which to use when, never have nested ternary operators or deeply nested control flow.

## Before Completion

- Verify behavior and edge cases, call out any left over items or concerns.
- **Explicit errors, no silent failures:** Fail visibly with actionable messages and never ignore possible errors.
- Run relevant linting, formatting, and build checks.
- Review the final diff for accidental changes and secrets.
