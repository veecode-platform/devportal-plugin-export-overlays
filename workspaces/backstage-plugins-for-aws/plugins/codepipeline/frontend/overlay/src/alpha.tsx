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
import {
  EntityCardBlueprint,
  EntityContentBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import { compatWrapper } from '@backstage/core-compat-api';
import { AwsCodePipelineApiClient, awsCodePipelineApiRef } from './api';
import { isAwsCodePipelineAvailable } from './components';

const awsCodePipelineApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: awsCodePipelineApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new AwsCodePipelineApiClient({ discoveryApi, fetchApi }),
    }),
});

/** Cartão da visão geral (era entity.page.overview/cards + EntityAwsCodePipelineCard). */
const awsCodePipelineEntityCard = EntityCardBlueprint.make({
  name: 'state',
  params: {
    filter: isAwsCodePipelineAvailable,
    loader: () =>
      import('./components/CodePipelineStateCard').then(m =>
        compatWrapper(<m.CodePipelineStateCard />),
      ),
  },
});

/**
 * Aba de execuções (EntityAwsCodePipelineExecutionsContent). O cenário não a monta; fica
 * desligada por padrão e pode ser ligada por app.extensions.
 */
const awsCodePipelineEntityContent = EntityContentBlueprint.make({
  name: 'executions',
  disabled: true,
  params: {
    path: '/aws-codepipeline',
    title: 'AWS CodePipeline',
    filter: isAwsCodePipelineAvailable,
    loader: () =>
      import('./components/Router').then(m => compatWrapper(<m.Router />)),
  },
});

export default createFrontendPlugin({
  pluginId: 'aws-codepipeline',
  extensions: [
    awsCodePipelineApi,
    awsCodePipelineEntityCard,
    awsCodePipelineEntityContent,
  ],
});
