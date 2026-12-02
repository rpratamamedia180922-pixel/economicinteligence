export const ROLES = [
  "Super Admin",
  "Organization Admin",
  "CEO",
  "CFO",
  "Economic Researcher",
  "Economist",
  "FP&A Analyst",
  "Cost Controller",
  "Treasury",
  "Risk Manager",
  "Auditor",
  "Viewer",
] as const;

export type AppRole = (typeof ROLES)[number];

export type Permission =
  | "view_macro"
  | "manage_data_sources"
  | "upload_observations"
  | "revise_observations"
  | "run_forecast"
  | "approve_model"
  | "manage_scenarios"
  | "run_financial_impact"
  | "edit_exposures"
  | "manage_risk"
  | "run_ai_agent"
  | "approve_ai_recommendation"
  | "generate_reports"
  | "manage_admin";

const ALL_PERMISSIONS: Permission[] = [
  "view_macro",
  "manage_data_sources",
  "upload_observations",
  "revise_observations",
  "run_forecast",
  "approve_model",
  "manage_scenarios",
  "run_financial_impact",
  "edit_exposures",
  "manage_risk",
  "run_ai_agent",
  "approve_ai_recommendation",
  "generate_reports",
  "manage_admin",
];

export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  "Super Admin": ALL_PERMISSIONS,
  "Organization Admin": [
    "view_macro",
    "manage_data_sources",
    "upload_observations",
    "revise_observations",
    "run_forecast",
    "approve_model",
    "manage_scenarios",
    "run_financial_impact",
    "edit_exposures",
    "manage_risk",
    "run_ai_agent",
    "approve_ai_recommendation",
    "generate_reports",
    "manage_admin",
  ],
  CEO: [
    "view_macro",
    "run_forecast",
    "manage_scenarios",
    "run_financial_impact",
    "run_ai_agent",
    "approve_ai_recommendation",
    "generate_reports",
  ],
  CFO: [
    "view_macro",
    "upload_observations",
    "run_forecast",
    "approve_model",
    "manage_scenarios",
    "run_financial_impact",
    "edit_exposures",
    "manage_risk",
    "run_ai_agent",
    "approve_ai_recommendation",
    "generate_reports",
  ],
  "Economic Researcher": [
    "view_macro",
    "manage_data_sources",
    "upload_observations",
    "revise_observations",
    "run_forecast",
    "manage_scenarios",
    "run_ai_agent",
    "generate_reports",
  ],
  Economist: [
    "view_macro",
    "upload_observations",
    "revise_observations",
    "run_forecast",
    "approve_model",
    "manage_scenarios",
    "run_ai_agent",
    "generate_reports",
  ],
  "FP&A Analyst": [
    "view_macro",
    "run_forecast",
    "manage_scenarios",
    "run_financial_impact",
    "edit_exposures",
    "run_ai_agent",
    "generate_reports",
  ],
  "Cost Controller": [
    "view_macro",
    "manage_scenarios",
    "run_financial_impact",
    "edit_exposures",
    "run_ai_agent",
    "generate_reports",
  ],
  Treasury: [
    "view_macro",
    "manage_scenarios",
    "run_financial_impact",
    "edit_exposures",
    "manage_risk",
    "run_ai_agent",
    "generate_reports",
  ],
  "Risk Manager": [
    "view_macro",
    "manage_scenarios",
    "run_financial_impact",
    "manage_risk",
    "run_ai_agent",
    "generate_reports",
  ],
  Auditor: ["view_macro", "generate_reports"],
  Viewer: ["view_macro"],
};

export function hasPermission(role: string, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as AppRole];
  if (!perms) return false;
  return perms.includes(permission);
}
