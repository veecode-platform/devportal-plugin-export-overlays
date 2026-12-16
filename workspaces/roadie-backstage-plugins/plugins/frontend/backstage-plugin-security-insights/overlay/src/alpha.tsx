/*
 * Entrada do front-end novo (NFS) acrescentada pela receita do DevPortal (m4, wrapper).
 * A raiz (createPlugin) fica intacta; esta entrada reaproveita os mesmos componentes.
 */
import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { compatWrapper } from '@backstage/core-compat-api';
import { isSecurityInsightsAvailable } from './components/SecurityInsightsTab';

/** Cartão da visão geral (era entity.page.overview/cards + EntityDependabotAlertsCard). */
const dependabotAlertsEntityCard = EntityCardBlueprint.make({
  name: 'dependabot-alerts',
  params: {
    filter: isSecurityInsightsAvailable,
    loader: () =>
      import('./components/DependabotAlertsWidget').then(m =>
        compatWrapper(<m.DependabotAlertsWidget />),
      ),
  },
});

export default createFrontendPlugin({
  pluginId: 'security-insights',
  extensions: [dependabotAlertsEntityCard],
});
