/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// ERZEUGT von tools/zielbild/kontext-uebersetzen.mjs aus ontologie/zielbild/kontext.ttl. Nicht von Hand ändern (MAP.2c, D31).
// kontext.ttl sha256 (ohne CR): 647adaa74bb3176d2bb0717d61b64170e90a3c820af69816feb2bdf979612887
import type { Kontextebene } from './zuordnung.ts';

/** Wie kontext.ttl (nur die Ebenen mit Rohfakt und Reihenfolge), für Aufrufer ohne kontext.ttl. */
export const ZUORDNUNG_VORGABE: readonly Kontextebene[] = [
  {"schluessel":"parzelle","klasse":"http://example.org/ivhb-ableitung#AVParzelle","stamm":"parzelle","reihenfolge":0,"kennung":"egrid","ebene":"ch.kantone.cadastralwebmap-farbe","begriff":"http://example.org/ivhb#Grundstueck","quelle":"https://w3id.org/ivhb/quelle/geoadmin-cadastralwebmap","verweise":[{"merkmal":"bfs","praedikat":"http://schema.org/containedInPlace","stamm":"https://ld.admin.ch/municipality/"}]},
  {"schluessel":"avGebaeude","klasse":"http://example.org/ivhb-ableitung#AVGebaeude","stamm":"avgebaeude","reihenfolge":1,"kennung":"egid","ebene":"ms:ogd-0401_arv_basis_avzh_bodenbedeckung_f","begriff":"https://w3id.org/bot#Building","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0401","verweise":[{"merkmal":"adresse","praedikat":"http://schema.org/address","stamm":"https://geo.ld.admin.ch/location/address/"},{"merkmal":"bfs","praedikat":"http://schema.org/containedInPlace","stamm":"https://ld.admin.ch/municipality/"}]},
  {"schluessel":"verkehrsbaulinien","klasse":"http://example.org/ivhb-ableitung#Verkehrsbaulinie","stamm":"verkehrsbaulinie","reihenfolge":2,"kennung":"objid","ebene":"ms:ogd-0158_arv_basis_abstandslinie_baulinie_l","begriff":"http://example.org/ivhb#Baulinie","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0158"},
  {"schluessel":"waldabstandslinien","klasse":"http://example.org/ivhb-ableitung#Waldabstandslinie","stamm":"waldabstandslinie","reihenfolge":3,"kennung":"objid","ebene":"ms:ogd-0152_arv_basis_abstandslinie_wald_l","begriff":"http://example.org/ivhb#Waldabstandslinie","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0152"},
  {"schluessel":"waldgrenzen","klasse":"http://example.org/ivhb-ableitung#Waldgrenze","stamm":"waldgrenze","reihenfolge":4,"kennung":"objid","ebene":"ms:ogd-0150_arv_basis_abstandslinie_waldgrenze_l","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0150"},
  {"schluessel":"gewaesserabstandslinien","klasse":"http://example.org/ivhb-ableitung#Gewaesserabstandslinie","stamm":"gewaesserabstandslinie","reihenfolge":5,"kennung":"objid","ebene":"ms:ogd-0153_arv_basis_abstandslinie_gewaesser_l","begriff":"http://example.org/ivhb#Gewaesserabstandslinie","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0153"},
  {"schluessel":"strassengebiet","klasse":"http://example.org/ivhb-ableitung#Strassengebiet","stamm":"strassengebiet","reihenfolge":6,"kennung":"egrid","ebene":"ms:ogd-0404_arv_basis_avzh_liegenschaften_f","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0404","verweise":[{"merkmal":"strasse","praedikat":"http://purl.org/dc/terms/relation","stamm":"https://geo.ld.admin.ch/location/street/"}]},
  {"schluessel":"bodenflaechen","klasse":"http://example.org/ivhb-ableitung#Bodenflaeche","stamm":"bodenflaeche","reihenfolge":7,"ebene":"ms:ogd-0401_arv_basis_avzh_bodenbedeckung_f","quelle":"https://w3id.org/ivhb/quelle/giszh-ogd-0401"},
];
