---
name: commit
description: Commit the current changes, showing the message first.
argument-hint: "[commit message]"
disable-model-invocation: true
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git add:*), Bash(git commit:*)
---

# Commit

Text typed after `/commit`:

<message>
$ARGUMENTS
</message>

Use only `git status`, `git diff`, `git add` and `git commit`. No other commands or tools, and never push.

## Steps

1. Run `git status --untracked-files=all`, `git diff --staged` and `git diff`. For a new file, read it with `git diff --no-index /dev/null <path>`. If there is nothing to commit, say so and stop.
2. Decide what goes in. If something is already staged, commit only that. Otherwise, take all the changes. Leave out anything that looks like a secret (`.env*`, keys, tokens) and say that you did.
3. Settle the message:
   - **Text was typed:** use it exactly as written. Don't reword, recase or add to it.
   - **Nothing was typed:** write one from the diff, in the style below.
4. Show me the message and the files it covers, then **stop and wait for my OK**. If I change the message, show it again.
5. Once I agree, stage the files by name with `git add -- <paths>` (skip this if they were already staged), then run `git commit -m '<message>'`. Keep the single quotes, so the shell doesn't expand anything; write a `'` inside the message as `'\''`.
6. Report the short hash that `git commit` prints.

## Message style

- One line: no body and no trailers, including `Co-Authored-By`.
- Sentence case: capitalise the first word and proper names only. No full stop.
- Imperative: "Add", "Fix", "Move", not "Added" or "Adds".
- No `feat:`, `fix:` or other prefix.
- Say what the change does, not which files it touched.

Examples:

- Add email and password auth and replace mock data with Supabase
- Fix locale flash on load and keep earned streaks when a schedule is edited
- Add ui-conventions skill and move the UI rules out of CLAUDE.md
