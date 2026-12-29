import { Button, Text } from "@appsmith/ads";
import styled from "styled-components";

export const Container = styled.div`
  padding-top: 8px;
  padding-bottom: 16px;
  overflow: auto;
  min-height: calc(360px + 52px);
`;

export const SectionTitle = styled(Text)`
  font-weight: 600;
  margin-bottom: 4px;
`;

export const SectionDesc = styled(Text)`
  margin-bottom: 12px;
`;

export const StyledButton = styled(Button)`
  display: inline-block;
`;

function UnlicensedGitCD() {
  return null;
}

export default UnlicensedGitCD;
