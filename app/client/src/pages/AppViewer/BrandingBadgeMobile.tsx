import React from "react";
import { importSvg } from "@appsmith/ads-old";

const AppsmithLogo = importSvg(
  async () => import("assets/svg/appsmith-logo-no-pad.svg"),
);

function BrandingBadge() {
  return (
    <span className="flex items-center p-1 px-2 space-x-2 bg-white rounded-md md:border md:flex z-3">
      <AppsmithLogo className="w-auto h-4" />
    </span>
  );
}

export default BrandingBadge;
