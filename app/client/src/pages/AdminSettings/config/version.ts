import type {
  AdminConfigType,
  Setting,
} from "ee/pages/AdminSettings/config/types";
import {
  CategoryType,
  SettingCategories,
  SettingTypes,
} from "ee/pages/AdminSettings/config/types";

export const config: AdminConfigType = {
  icon: "info-fill",
  type: SettingCategories.ADMIN_CENTRAL,
  categoryType: CategoryType.INSTANCE,
  controlType: SettingTypes.GROUP,
  title: "Admin central",
  subText: "Important information about this MTS | P14G DSAPP instance.",
  canSave: false,
  settings: [
    {
      id: "APPSMITH_CURRENT_VERSION",
      category: SettingCategories.ADMIN_CENTRAL,
      controlType: SettingTypes.TEXT,
      label: "Current version",
      labelKind: "heading-m",
    },
  ] as Setting[],
};
