import React from "react";
import { useSelector } from "react-redux";
import { getFilteredErrors } from "selectors/debuggerSelectors";
import ErrorLog from "./ErrorLogs/ErrorLog";

// This component is used to fetch the errors from the store and pass it to the error log component.
function Errors(props: { hasShortCut?: boolean }) {
  const errors = useSelector(getFilteredErrors);

  return <ErrorLog errors={errors} hasShortCut={props.hasShortCut} />;
}

export default Errors;
