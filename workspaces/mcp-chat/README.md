# MCP Chat overrides

This workspace exports `@backstage-community/plugin-mcp-chat` 0.10.1 and `@backstage-community/plugin-mcp-chat-backend` 0.14.1 from source `c9954ad4` (Backstage 1.54.7), for the VeeCode 4.x portal, which runs the new frontend system.

| Override | File | Effect |
| --- | --- | --- |
| Backend overlay | `plugins/mcp-chat-backend/overlay/src/` | Replaces the upstream backend files. Adds the per-user authorization header for internal MCP servers (`getRuntimeAuthorizationHeader`), retry with backoff (`scheduleRetry`), the multi-step tool loop with the `execute-template` guardrail, and the VeeCode provider defaults. |
| Patch | `patches/1-proxy-addr-2.0.8.patch` | Moves `proxy-addr` to 2.0.8 in `yarn.lock` (CVE-2026-90711, critical). |

The overlay was re-rolled over 0.14.1 with a three-way merge (base 0.8.0). What upstream added is kept: `disabledTools`, `toolCallTimeout`, `maxTokens`, `temperature`, and `max_completion_tokens` for the o-series and gpt-5. `disabledTools` also applies to servers that only connect on a retry.

The defaults that differ from upstream, when the configuration does not set them, are `temperature` 0.2 (upstream: 0.7 for OpenAI, unset for Claude) and the output limit (4096 for gpt-5 and the o-series, by model family for Claude). Four upstream tests assert the upstream temperature and fail for that reason only: one in `openai-provider.test.ts`, three in `provider-config.test.ts`.

## Check on a source bump

1. `override-sources.sh` copies each overlay file over the upstream file whole. Before moving `repo-ref`, re-roll the overlay files against the new upstream, or upstream changes to them are lost without a conflict.
2. Run the backend tests. `MCPClientServiceImpl.veecode.test.ts` covers the per-user token, the refusal without credentials, the tool timeout and `disabledTools` on retry.
3. Remove the patch once the source's `yarn.lock` resolves `proxy-addr` to 2.0.8 or later.
