/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Technisch bedingte Dachaufbauten (Kamine, Lüftungsanlagen, Sonnenkollektoren, Antennen) zählen für die Höhen nicht
 * (IVHB Ziffer 5.1, Skizze 5.1; ZH-Leitfaden zu § 281 PBG: «fallen für die Messung ausser Betracht»). Für das
 * Bauvolumen der Baumassenziffer gehören sie dagegen zum Baukörper (§ 258 PBG), deshalb nimmt der Aufrufer sie nur aus
 * den Höhenmessungen. Dass ein solcher Aufbau das technisch notwendige Mass nicht überschreitet, lässt sich aus dem
 * Modell nicht prüfen.
 *
 * Erkannt am IFC-Typ und, bei allgemeinen Typen wie `IfcBuildingElementProxy`, am Namen des Bauteils. Dachgauben und
 * Liftüberfahrten sind keine technisch bedingten Aufbauten und bleiben drin (§ 292 PBG begrenzt ihre Breite).
 */

/** Types that are technical roof structures whatever they are called. */
const TECHNISCHE_TYPEN: ReadonlySet<string> = new Set(['IfcChimney', 'IfcSolarDevice', 'IfcAntenna']);

/** General types of which the name decides. */
const NAMENS_TYPEN: ReadonlySet<string> = new Set([
  'IfcBuildingElementProxy',
  'IfcFlowTerminal',
  'IfcFlowSegment',
  'IfcFlowFitting',
  'IfcFlowController',
  'IfcDistributionElement',
  'IfcDistributionFlowElement',
  'IfcCommunicationsAppliance',
  'IfcElectricAppliance',
  'IfcEnergyConversionDevice',
  'IfcCovering',
  'IfcPlate',
  'IfcMember',
]);

const TECHNISCHER_NAME =
  /kamin|schornstein|rauchabzug|rauchrohr|chimney|l(?:ü|ue|u)ftung|entl(?:ü|ue|u)ft|abluft|fortluft|dunstrohr|ventilat|antenne|photovolt|solar|kollektor|\bpv\b|blitz|fangstange|dachentw(?:ä|ae|a)sserung/i;

/** Whether a building element is a technically required roof structure that does not count for the heights. */
export function istTechnischerDachaufbau(ifcType: string | undefined, name: string | undefined): boolean {
  const typ = ifcType ?? '';
  if (TECHNISCHE_TYPEN.has(typ)) return true;
  return NAMENS_TYPEN.has(typ) && TECHNISCHER_NAME.test(name ?? '');
}
