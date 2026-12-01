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
import { z } from 'zod';
import { mockServices } from '@backstage/backend-test-utils';
import type { Entity } from '@backstage/catalog-model';
import type { CatalogService } from '@backstage/plugin-catalog-node';
import {
  createFetchTemplateMetadataAction,
  fetchSoftwareTemplateMetadata,
} from './createFetchTemplateMetadataAction';

const credentials = {
  principal: { type: 'service', subject: 'test' },
  token: 'test-token',
};

const template: Entity = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: { name: 'create-app', namespace: 'default' },
  spec: {
    owner: 'group:default/platform',
    parameters: [
      {
        title: 'App',
        required: ['appName'],
        properties: { appName: { type: 'string', title: 'Name' } },
      },
    ],
    steps: [
      { id: 'fetch', action: 'fetch:template', input: { url: './skeleton' } },
    ],
  },
};

describe('fetch-template-metadata: templateRef and raw fields', () => {
  const catalog = { getEntities: jest.fn() } as unknown as CatalogService;
  const logger = mockServices.logger.mock();
  const auth = mockServices.auth.mock();
  const getEntities = catalog.getEntities as jest.Mock;
  const request = () => getEntities.mock.calls[0][0];

  beforeEach(() => {
    jest.clearAllMocks();
    getEntities.mockResolvedValue({ items: [template] });
  });

  it('filters by the templateRef that execute-template takes', async () => {
    await fetchSoftwareTemplateMetadata(catalog, credentials, logger, auth, {
      templateRef: 'template:default/create-app',
    });

    expect(request().filter).toEqual({
      kind: 'Template',
      'metadata.name': 'create-app',
      'metadata.namespace': 'default',
    });
  });

  it('reads a bare templateRef as a Template in the default namespace', async () => {
    await fetchSoftwareTemplateMetadata(catalog, credentials, logger, auth, {
      templateRef: 'create-app',
    });

    expect(request().filter).toEqual({
      kind: 'Template',
      'metadata.name': 'create-app',
      'metadata.namespace': 'default',
    });
  });

  it('refuses a templateRef of another kind', async () => {
    await expect(
      fetchSoftwareTemplateMetadata(catalog, credentials, logger, auth, {
        templateRef: 'component:default/create-app',
      }),
    ).rejects.toThrow('not a Template');
    expect(getEntities).not.toHaveBeenCalled();
  });

  it('refuses an empty templateRef instead of listing every Template', async () => {
    await expect(
      fetchSoftwareTemplateMetadata(catalog, credentials, logger, auth, {
        templateRef: ' ',
      }),
    ).rejects.toThrow('templateRef is empty');
    expect(getEntities).not.toHaveBeenCalled();
  });

  it('refuses a name and a templateRef that point to different templates', async () => {
    await expect(
      fetchSoftwareTemplateMetadata(catalog, credentials, logger, auth, {
        name: 'add-piece',
        templateRef: 'template:default/create-app',
      }),
    ).rejects.toThrow('different templates');
  });

  it('returns the raw parameters and leaves the raw steps out by default', async () => {
    const result = await fetchSoftwareTemplateMetadata(
      catalog,
      credentials,
      logger,
      auth,
      { templateRef: 'template:default/create-app' },
    );

    expect(request().fields).not.toContain('spec.steps');
    expect(result.templates[0].parameters).toBe(
      JSON.stringify(template.spec?.parameters),
    );
    expect(result.templates[0]).not.toHaveProperty('steps');
    expect(result.templates[0].templateRef).toBe('template:default/create-app');
  });

  it('returns the raw steps with includeSteps', async () => {
    const result = await fetchSoftwareTemplateMetadata(
      catalog,
      credentials,
      logger,
      auth,
      { templateRef: 'template:default/create-app', includeSteps: true },
    );

    expect(request().fields).toContain('spec.steps');
    expect(result.templates[0].parameters).toBe(
      JSON.stringify(template.spec?.parameters),
    );
    expect(result.templates[0].steps).toBe(
      JSON.stringify(template.spec?.steps),
    );
  });

  it('refuses an argument the tool does not declare', () => {
    const register = jest.fn();
    createFetchTemplateMetadataAction({
      actionsRegistry: { register } as any,
      catalog,
      logger,
      auth,
    });
    const input = register.mock.calls[0][0].schema.input(z);

    expect(
      input.safeParse({ templateRef: 'template:default/create-app' }).success,
    ).toBe(true);
    expect(input.safeParse({ templateName: 'create-app' }).success).toBe(false);
  });
});
