## Activity 1: Architecture review (22 Dec 2026)
- Tool: CodeZero chat, OpenRouter, Auto (free)
- Prompt: Review docs/ARCHITECTURE.md for a MERN deployment risk monitor. Identify missing components, data integrity problems and ownership or security gaps. Don't change any files.
- Useful suggestions: email case, period values, rule thresholds in history, security middleware.
- Rejected: CORS claim, assessment locking, cascade deletes.
- Evaluation help: I also used Claude to assess the suggestions.
- What I verified:
- Outcome: - What I verified: Ran git status and found no unexpected file changes. Checked section 3 and confirmed the original draft required unique emails but did not mention lowercasing them.