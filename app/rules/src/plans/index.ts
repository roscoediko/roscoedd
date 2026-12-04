// Every planned campaign, and its art. Add a new plan here (and its art) and the app, the guide and the art tools pick it up.
import type { CampaignPlan } from "../campaign";
import { DEFIAS } from "./defias";
import { DEFIAS_ART, type PlanArt } from "./defias-art";

export const PLANS: CampaignPlan[] = [DEFIAS];
export const PLAN_ART: Record<string, PlanArt> = { [DEFIAS.id]: DEFIAS_ART };
