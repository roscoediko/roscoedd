// Every planned campaign, and its art. Add a new plan here (and its art) and the app, the guide and the art tools pick it up.
import type { CampaignPlan } from "../campaign";
import { DEFIAS } from "./defias";
import { DEFIAS_ART, type PlanArt } from "./defias-art";
import { BURNING_BLADE } from "./burning-blade";
import { BURNING_BLADE_ART } from "./burning-blade-art";
import { SHADOW_IN_THE_COURT } from "./shadow-in-the-court";
import { SHADOW_IN_THE_COURT_ART } from "./shadow-in-the-court-art";
import { COUNCIL_IN_THE_SHADOW } from "./council-in-the-shadow";
import { COUNCIL_IN_THE_SHADOW_ART } from "./council-in-the-shadow-art";

export const PLANS: CampaignPlan[] = [DEFIAS, BURNING_BLADE, SHADOW_IN_THE_COURT, COUNCIL_IN_THE_SHADOW];
export const PLAN_ART: Record<string, PlanArt> = { [DEFIAS.id]: DEFIAS_ART, [BURNING_BLADE.id]: BURNING_BLADE_ART, [SHADOW_IN_THE_COURT.id]: SHADOW_IN_THE_COURT_ART, [COUNCIL_IN_THE_SHADOW.id]: COUNCIL_IN_THE_SHADOW_ART };
