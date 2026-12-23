import { systemInfoTool } from "@cryptoapis-io/mcp-shared";
import { amlTool } from "./aml/index.js";
import { kytTool } from "./kyt/index.js";

export const tools = [amlTool, kytTool, systemInfoTool] as const;
