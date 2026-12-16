/*
 * Entrada do front-end novo (NFS) acrescentada pela receita do DevPortal (m4, wrapper).
 * A raiz (createPlugin) fica intacta; esta entrada reaproveita os mesmos componentes.
 */
import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { compatWrapper } from '@backstage/core-compat-api';
import type { Entity } from '@backstage/catalog-model';

/** Anotação de onde o cenário lê o endereço (props.srcFromAnnotation do cenário). */
const ANOTACAO = 'iframe/src';
const temAnotacao = (entity: Entity) =>
  Boolean(entity.metadata.annotations?.[ANOTACAO]);

/** Aba "IFrame" (era entity.page.iframe + EntityIFrameCard com srcFromAnnotation). */
const iframeEntityContent = EntityContentBlueprint.make({
  name: 'iframe',
  params: {
    path: '/iframe',
    title: 'IFrame',
    filter: temAnotacao,
    loader: () =>
      import('./components/IFrameComponent').then(m =>
        compatWrapper(<m.IFrameCard srcFromAnnotation={ANOTACAO} />),
      ),
  },
});

export default createFrontendPlugin({
  pluginId: 'iframe',
  extensions: [iframeEntityContent],
});
