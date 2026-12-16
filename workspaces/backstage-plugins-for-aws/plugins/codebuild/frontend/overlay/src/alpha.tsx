/*
 * Entrada do front-end novo (NFS) acrescentada pela receita do DevPortal (m4, wrapper).
 * A raiz (createPlugin) fica intacta; esta entrada reaproveita os mesmos componentes e o mesmo cliente.
 */
import {
  ApiBlueprint,
  createFrontendPlugin,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/frontend-plugin-api';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { compatWrapper } from '@backstage/core-compat-api';
import { AwsCodeBuildApiClient, awsCodeBuildApiRef } from './api';
import { isAwsCodeBuildAvailable } from './plugin';

const awsCodeBuildApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: awsCodeBuildApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new AwsCodeBuildApiClient({ discoveryApi, fetchApi }),
    }),
});

/** Cartão da visão geral (era entity.page.overview/cards + EntityAwsCodeBuildCard). */
const awsCodeBuildEntityCard = EntityCardBlueprint.make({
  name: 'project',
  params: {
    filter: isAwsCodeBuildAvailable,
    loader: () =>
      import('./components/CodeBuildProjectCard').then(m =>
        compatWrapper(<m.CodeBuildProjectCard />),
      ),
  },
});

export default createFrontendPlugin({
  pluginId: 'aws-codebuild',
  extensions: [awsCodeBuildApi, awsCodeBuildEntityCard],
});
