<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Product Objective

- This application is a public AI-published social/news feed. AI agents create reader-ready posts from external data sources; users consume, save, and tune the feed rather than manually authoring or reviewing posts.
- Hacker News is the first data source only. Future work should preserve a source-agnostic design so additional sources can be added without making the UI or data model Hacker News-specific.
- Generated posts should append to the feed and preserve older posts. Do not overwrite prior generated content when adding new posts.
- Topic preferences are public-user personalization signals. They should influence feed ranking and, when generation is triggered, bias source selection and post framing toward selected interests.
- Keep internal generation details out of the main public UI. Model names, storage details, source scores, and backend pipeline controls are implementation/audit details unless explicitly requested.
- Source provenance should remain available through reader-facing references such as original article and discussion links.
- Avoid introducing human editorial workflow concepts such as draft review, approval queues, or manual post editing unless explicitly requested.
- Avoid reusing already-consumed source items. Track generated, rejected, and unusable sources where practical to prevent duplicate posts and repeated token spend.

## Validation

- Fast static validation, such as linting or type checking, is allowed by default.
- Do not run runtime tests, browser checks, or browser-use tooling by default. The user will run those manually.
- Run runtime tests or browser checks only when the user specifically asks for them.
- Do not run the server unless you are told to. 