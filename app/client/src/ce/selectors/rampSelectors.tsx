import { createSelector } from "reselect";
import type { DefaultRootState } from "react-redux";
import { getAppsmithConfigs } from "ee/configs";
import {
  CUSTOMER_PORTAL_URL_WITH_PARAMS,
  PRICING_PAGE_URL,
} from "constants/ThirdPartyConstants";
import { selectFeatureFlags } from "./featureFlagsSelectors";
import { isMultiOrgFFEnabled } from "ee/utils/planHelpers";
import { WORKSPACE_SETTINGS_LICENSE_PAGE_URL } from "constants/routes";

const { cloudHosting, customerPortalUrl, pricingUrl } = getAppsmithConfigs();

const organizationState = (state: DefaultRootState) => state.organization;
const uiState = (state: DefaultRootState) => state.ui;

export const getRampLink = ({
  feature,
  isBusinessFeature = true,
  section,
}: {
  section: string;
  feature: string;
  isBusinessFeature?: boolean;
}) =>
  createSelector(
    organizationState,
    selectFeatureFlags,
    (organization, featureFlags) => {
      const instanceId = organization?.instanceId;
      const source = cloudHosting ? "cloud" : "CE";
      const isCloudBillingEnabled = isMultiOrgFFEnabled(featureFlags);

      if (isCloudBillingEnabled) {
        return WORKSPACE_SETTINGS_LICENSE_PAGE_URL;
      }

      const RAMP_LINK_TO = isBusinessFeature
        ? CUSTOMER_PORTAL_URL_WITH_PARAMS(
            customerPortalUrl,
            source,
            instanceId,
            feature,
            section,
          )
        : PRICING_PAGE_URL(pricingUrl, source, instanceId, feature, section);

      return RAMP_LINK_TO;
    },
  );

export const showProductRamps = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  rampName: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  isEnterpriseOnlyFeature = false,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  isFeatureFlagEnabled?: boolean,
) => createSelector(uiState, () => false);
