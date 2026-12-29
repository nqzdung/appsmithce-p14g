import { ConfigFactory } from "pages/AdminSettings/config/ConfigFactory";

import { config as ProfileConfig } from "pages/AdminSettings/config/profile";
import { config as GeneralConfig } from "ee/pages/AdminSettings/config/general";
import { config as EmailConfig } from "pages/AdminSettings/config/email";
import { config as InstanceSettings } from "ee/pages/AdminSettings/config/instanceSettings";
import { config as Configuration } from "ee/pages/AdminSettings/config/configuration";
import { config as AdminCentralConfig } from "ee/pages/AdminSettings/config/version";
import { config as Authentication } from "ee/pages/AdminSettings/config/authentication";
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- Ask AI is CE-owned; CE cannot add an ee/ shim (pre-push architecture guard).
import { config as AIConfig } from "ce/pages/AdminSettings/config/ai";
import {
  config as SupportConfig,
  shouldRegisterSupport,
} from "ee/pages/AdminSettings/config/support";
import {
  config as AccountRecoveryConfig,
  shouldRegisterAccountRecovery,
} from "ee/pages/AdminSettings/config/accountRecovery";

import { selectFeatureFlags } from "ee/selectors/featureFlagsSelectors";
import store from "store";
import { isMultiOrgFFEnabled } from "ee/utils/planHelpers";
import { getCurrentUser } from "selectors/usersSelectors";
import { getShowAdminSettings } from "ee/utils/BusinessFeatures/adminSettingsHelpers";
import {
  getMcpServerConfig,
  mcpKeys,
} from "ee/pages/AdminSettings/config/mcpServer";
import { getIsMcpEnabled } from "ee/selectors/organizationSelectors";

const featureFlags = selectFeatureFlags(store.getState());
const isMultiOrgEnabled = isMultiOrgFFEnabled(featureFlags);
const isMCPEnabled = getIsMcpEnabled(store.getState());
const user = getCurrentUser(store.getState());
const isFeatureEnabled = featureFlags.license_gac_enabled;
const isSuperUser = getShowAdminSettings(isFeatureEnabled, user);

// Profile categories
ConfigFactory.register(ProfileConfig);

if (isMCPEnabled) ConfigFactory.register(mcpKeys);

// Organisation categories
if (isSuperUser) ConfigFactory.register(GeneralConfig);

if (isSuperUser && !isMultiOrgEnabled) ConfigFactory.register(EmailConfig);

if (isSuperUser) ConfigFactory.register(AIConfig);

if (isSuperUser && isMultiOrgEnabled)
  ConfigFactory.register(getMcpServerConfig(isMultiOrgEnabled));

// User management categories
if (isSuperUser) ConfigFactory.register(Authentication);

if (shouldRegisterAccountRecovery(user, featureFlags))
  ConfigFactory.register(AccountRecoveryConfig);

// Instance categories
if (isSuperUser && !isMultiOrgEnabled)
  ConfigFactory.register(AdminCentralConfig);

if (isSuperUser && !isMultiOrgEnabled) ConfigFactory.register(InstanceSettings);

if (isSuperUser && !isMultiOrgEnabled) ConfigFactory.register(Configuration);

if (isSuperUser && !isMultiOrgEnabled)
  ConfigFactory.register(getMcpServerConfig(isMultiOrgEnabled));

if (shouldRegisterSupport(user, isMultiOrgEnabled))
  ConfigFactory.register(SupportConfig);

export default ConfigFactory;
