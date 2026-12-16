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
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { compatWrapper } from '@backstage/core-compat-api';
import { AmazonEcsApiClient, amazonEcsApiRef } from './api';
import { isAmazonEcsServiceAvailable } from './components';

const amazonEcsApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: amazonEcsApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new AmazonEcsApiClient({ discoveryApi, fetchApi }),
    }),
});

/** Aba "Amazon ECS" (era entity.page.amazon-ecs + EntityAmazonEcsServicesContent). */
const amazonEcsEntityContent = EntityContentBlueprint.make({
  name: 'services',
  params: {
    path: '/amazon-ecs',
    title: 'Amazon ECS',
    filter: isAmazonEcsServiceAvailable,
    loader: () =>
      import('./components/Router').then(m => compatWrapper(<m.Router />)),
  },
});

export default createFrontendPlugin({
  pluginId: 'amazon-ecs',
  extensions: [amazonEcsApi, amazonEcsEntityContent],
});
