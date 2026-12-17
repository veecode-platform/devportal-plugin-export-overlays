/*
 * Copyright 2025 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import { createHash } from 'node:crypto';
import type {
  AuthService,
  BackstageCredentials,
  DiscoveryService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';
import { abortable } from './waitForScaffolderTask';

const REPORT_TIMEOUT_MS = 2_000;

/**
 * Records a template run started through MCP in Adoption Insights, as the
 * portal's Create button does: the "top templates" panel counts events with
 * action "click", subject "Create" and plugin ID "scaffolder", grouped by the
 * template's entity ref. Only user callers are reported, because the
 * Adoption Insights backend accepts events from users alone. A failure is
 * logged and never reaches the caller.
 */
export async function reportTemplateRun(options: {
  auth: AuthService;
  discovery: DiscoveryService;
  logger: LoggerService;
  credentials: BackstageCredentials;
  templateRef: string;
  taskId: string;
}): Promise<void> {
  const { auth, discovery, logger, credentials, templateRef, taskId } = options;
  try {
    if (!auth.isPrincipal(credentials, 'user')) {
      return;
    }
    const userName = credentials.principal.userEntityRef;
    const event = {
      action: 'click',
      subject: 'Create',
      context: {
        pluginId: 'scaffolder',
        entityRef: stringifyEntityRef(
          parseEntityRef(templateRef, {
            defaultKind: 'template',
            defaultNamespace: 'default',
          }),
        ),
        userName,
        userId: createHash('sha256').update(userName).digest('hex'),
        timestamp: new Date().toISOString(),
      },
      attributes: { channel: 'mcp', taskId },
    };
    const signal = AbortSignal.timeout(REPORT_TIMEOUT_MS);
    const [{ token }, baseUrl] = await abortable(
      Promise.all([
        auth.getPluginRequestToken({
          onBehalfOf: credentials,
          targetPluginId: 'adoption-insights',
        }),
        discovery.getBaseUrl('adoption-insights'),
      ]),
      signal,
    );
    const response = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify([event]),
      signal,
    });
    if (!response.ok) {
      throw new Error(`Adoption Insights answered ${response.status}`);
    }
  } catch (error) {
    logger.warn(
      `Could not record template run ${taskId} in Adoption Insights: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
