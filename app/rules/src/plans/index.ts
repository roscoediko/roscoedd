// Every planned campaign, and its art. Add a new plan here (and its art) and the app, the guide and the art tools pick it up.
import type { CampaignPlan } from "../campaign";
import { DEFIAS } from "./defias";
import { DEFIAS_ART, type PlanArt } from "./defias-art";
import { BURNING_BLADE } from "./burning-blade";
import { BURNING_BLADE_ART } from "./burning-blade-art";

export const PLANS: CampaignPlan[] = [DEFIAS, BURNING_BLADE];
export const PLAN_ART: Record<string, PlanArt> = { [DEFIAS.id]: DEFIAS_ART, [BURNING_BLADE.id]: BURNING_BLADE_ART };
