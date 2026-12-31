"""The measurements, one building body at a time.

Oberkante der Dachkonstruktion: upper face of the roof element less the roof covering (layers named in EINDECKUNG_NAMEN,
decision Projektteam 2026-11-19), the same for Fassadenhöhe, Gesamthöhe and Kniestock.
Fassadenhöhe (IVHB 5.2, § 278 PBG): along each side of the Fassadenflucht the upper face of the roof construction is read
at sample points (vertical ray); minus the terrain at the same point; the largest value over the eaves sides counts.
Sides along which the roof rises by at least GIEBEL_MIN_ANSTIEG_M are gable-sided and reported, not judged.
Gesamthöhe (IVHB 5.1, rule Projektteam 19.11.): highest point of the roof construction minus the lowest terrain point under the
ridge line (Satteldach, Walmdach), the high edge (Pultdach) or the whole roof surface (Flachdach).
Kniestock (IVHB 5.3): highest roof cut on the eaves sides minus the upper face of the Dachgeschoss floor slab.
Grenzabstand (IVHB 7.1), 2D: distance of the projected Fassadenlinie (here: the Fassadenflucht) to the parcel boundary.
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict

import numpy as np
from shapely.geometry import Point, Polygon, LineString, MultiLineString

from .geometrie import (Modell, Dach, vereinige, baukoerper_umrisse, innere_ringe, dachnetze, eindeckung, aussenwaende, nach_innen, seiten, proben,
                        dach_baukoerper,
                        GIEBEL_MIN_ANSTIEG_M, MIN_SEITE_M, STEIL_NZ)
from .terrain import Terrain

#: A floor slab counts as Dachgeschoss floor when its upper face lies at least this far below the eaves cut (m).
KNIESTOCK_MIN_ABSTAND_M = 0.3
#: Where the roof does not reach the Fassadenflucht, it is read this far behind it (about one wall thickness, m). Own assumption.
DACH_HINTER_FLUCHT_M = 0.5
#: Gesamthöhe: vertices within this of the highest one belong to the ridge line / high edge (m). Own assumption.
FIRST_TOLERANZ_M = 0.02
#: A roof counts as flat when every upper face is inclined less than this (degrees). Own assumption.
FLACHDACH_MAX_NEIGUNG_GRAD = 5.0
#: Kleinbaute / Anbaute (§ 2a Abs. 1 und 2 ABV; ivhb-zh.ttl ZH_KleinAnbaute_*; DECISIONS 42: by Grundfläche and Höhe).
KLEINBAUTE_MAX_GRUNDFLAECHE_M2 = 50.0
KLEINBAUTE_MAX_HOEHE_FLACH_M = 4.0
KLEINBAUTE_MAX_HOEHE_SCHRAEG_M = 5.0
#: A Kleinbaute candidate this close to another building body is an Anbaute (m). Own assumption.
ANBAUTE_ABSTAND_M = 0.5


def hoechster_teil(dach: Dach, abstand: float = 0.5):
    """The highest part of the roof (rule Projektteam 2026-11-19): ridge line (Satteldach, Walmdach), high edge (Pultdach), or the
    whole roof surface (Flachdach). Returns (art, geometry in plan, sample points [(e, n)])."""
    oben = dach.nz >= STEIL_NZ
    T = dach.T[oben]
    if not len(T):
        return None, None, []
    if (dach.nz[oben] >= np.cos(np.radians(FLACHDACH_MAX_NEIGUNG_GRAD))).all():
        flaeche = vereinige([Polygon(t[:, :2]) for t in T if Polygon(t[:, :2]).area > 1e-9]).buffer(0)
        x0, y0, x1, y1 = flaeche.bounds
        gx, gy = np.meshgrid(np.arange(x0, x1 + abstand, abstand), np.arange(y0, y1 + abstand, abstand))
        pts = [(e, n) for e, n in zip(gx.ravel(), gy.ravel()) if flaeche.contains(Point(e, n))]
        rand = flaeche.exterior if flaeche.geom_type == "Polygon" else vereinige([g.exterior for g in flaeche.geoms])
        pts += [(q.x, q.y) for q in (rand.interpolate(d) for d in np.arange(0, rand.length, abstand))]
        return "Dachfläche (Flachdach)", flaeche, pts
    zmax = T[:, :, 2].max()
    kanten = set()
    for t in T:
        for i, j in ((0, 1), (1, 2), (2, 0)):
            a, b = t[i], t[j]
            if a[2] >= zmax - FIRST_TOLERANZ_M and b[2] >= zmax - FIRST_TOLERANZ_M and np.hypot(*(a[:2] - b[:2])) > 1e-6:
                kanten.add(tuple(sorted((tuple(np.round(a[:2], 6)), tuple(np.round(b[:2], 6))))))
    if kanten:
        linie = vereinige([LineString(k) for k in kanten])
        teile = list(linie.geoms) if hasattr(linie, "geoms") else [linie]
        pts = []
        for g in teile:
            pts += [(q.x, q.y) for q in (g.interpolate(d) for d in np.append(np.arange(0, g.length, abstand), g.length))]
        return "Firstlinie", linie, pts
    spitze = T.reshape(-1, 3)[T.reshape(-1, 3)[:, 2].argmax()]
    return "Spitze", Point(spitze[:2]), [tuple(spitze[:2])]


@dataclass
class Seite:
    nr: int
    wkt: str
    laenge: float
    dach_min: float | None
    dach_max: float | None
    giebelseitig: bool | None
    hoehe_ueber_terrain: float | None = None
    punkt: list[float] | None = None
    terrain: float | None = None
    grenzabstand: float | None = None


@dataclass
class Baukoerper:
    nr: int
    umriss_wkt: str
    flaeche: float
    seiten: list[Seite] = field(default_factory=list)
    fassadenhoehe: float | None = None
    fassadenhoehe_seite: int | None = None
    fassadenhoehe_giebel: float | None = None
    gesamthoehe: float | None = None
    gesamthoehe_punkt: list[float] | None = None
    gesamthoehe_terrain: float | None = None
    gesamthoehe_terrain_punkt: list[float] | None = None
    gesamthoehe_bezug: str | None = None
    gesamthoehe_bezug_wkt: str | None = None
    kniestock: float | None = None
    kniestock_boden: float | None = None
    kniestock_oben: float | None = None
    grenzabstand: float | None = None
    umriss_quelle: str = "Aussenwände"
    kleinbaute_kandidat: bool | None = None
    kleinbaute_art: str | None = None
    kniestock_platte: str | None = None      # GUID of the Dachgeschoss floor slab the Kniestock is measured from
    dach_gids: list[str] = field(default_factory=list)  # roofs of a body from the roof projection (M.3), sorted
    steildach: bool | None = None
    attika: list[dict] = field(default_factory=list)
    eindeckung: list[dict] = field(default_factory=list)
    hinweise: list[str] = field(default_factory=list)

    def als_dict(self) -> dict:
        return asdict(self)


def _r(x, n=4):
    return None if x is None else round(float(x), n)


def miss(modell: Modell, terrain: Terrain, parzelle: Polygon | None = None, abstand: float = 0.5,
         eindeckung_abziehen: bool = True, gesamthoehe_mit_eindeckung: bool = False) -> list[Baukoerper]:
    """`eindeckung_abziehen=False` measures the upper face of the roof element (only for comparisons with the old TS path).
    `gesamthoehe_mit_eindeckung=True` keeps the covering in the Gesamthöhe only (the rule before Projektteam's decision of 19.11.)."""
    umrisse = baukoerper_umrisse(modell)
    alle_daecher = dachnetze(modell)
    waende = aussenwaende(modell)
    innen = innere_ringe(modell)
    out: list[Baukoerper] = []
    koerper = [(u, None) for u in umrisse] + dach_baukoerper(modell, umrisse, alle_daecher)
    for nr, (umriss, eigene_daecher) in enumerate(koerper, start=1):
        bk = Baukoerper(nr=nr, umriss_wkt=umriss.wkt, flaeche=_r(umriss.area, 3))
        zone = umriss.buffer(3.0)
        if eigene_daecher is None:
            daecher = [d for d in alle_daecher if zone.contains(Point(d.V[:, :2].mean(0)))]
        else:
            daecher = eigene_daecher
            bk.umriss_quelle = "Dachprojektion"
            bk.dach_gids = sorted(d.gid for d in eigene_daecher)
            bk.hinweise.append("Annahme: kein geschlossener Wandumriss (offene Garage, Carport); Umriss und Grundfläche aus der"
                               " Projektion des Dachs (§ 258 Abs. 3 PBG offen, Projektteam)")
        abzug = {}
        for d in daecher:
            dicke, namen, hw = eindeckung(modell, d.gid) if eindeckung_abziehen else (0.0, [], None)
            if hw:
                bk.hinweise.append(f"{d.name or d.gid}: {hw}")
            if dicke is None:
                bk.hinweise.append(f"Eindeckung nicht abziehbar ({d.name or d.gid}: kein Schichtenaufbau); Oberseite der Platte gemessen")
                dicke = 0.0
            elif dicke == 0.0 and eindeckung_abziehen:
                bk.hinweise.append(f"keine Schicht ist Eindeckung ({d.name or d.gid}); Oberseite der Platte gemessen")
            abzug[d.gid] = dicke
            bk.eindeckung.append({"element": d.gid, "name": d.name, "dicke": _r(dicke), "schichten": namen})
        dach = Dach(daecher, abzug)
        dach_ges = Dach(daecher) if gesamthoehe_mit_eindeckung else dach
        if eigene_daecher is None:
            krone = Dach([w for w in waende if zone.contains(Point(w.V[:, :2].mean(0)))])
        else:
            # only the walls of this body: under its roof and not higher than it (the house wall next to a carport is not its Brüstung)
            dach_oben = max(float(d.V[:, 2].max()) for d in eigene_daecher)
            krone = Dach([w for w in waende if umriss.buffer(0.3).contains(Point(w.V[:, :2].mean(0))) and float(w.V[:, 2].max()) <= dach_oben + 0.05])
        if not dach:
            bk.hinweise.append("keine Dachkonstruktion (IfcRoof / IfcSlab ROOF) über diesem Umriss: Höhen nicht gemessen")
        # --- sides: roof construction along the Fassadenflucht; where an external wall (Brüstung, Attika) stands higher than
        # the roof at the facade, its crown counts (§ 278 Abs. 2 PBG for flat roofs; with a pitched roof the wall ends below the roof)
        mit_bruestung = 0
        # set-back rings (Attikageschoss, walls may be open on one side, hence the hull) inside this body: the fallback
        # "roof behind the Flucht" must not read their roof
        zurueck = [r.convex_hull.buffer(0.1) for r in innen if umriss.buffer(0.01).contains(r)]
        for i, s in enumerate(seiten(umriss), start=1):
            pts = proben(s, abstand)
            z = []
            for e, n in pts:
                hd = dach.hoehe_an(e, n) if dach else None
                if hd is None and dach:
                    # the roof construction stops behind the facade (flat roof between the walls): read it just behind
                    ei, ni = nach_innen(umriss, s, e, n, DACH_HINTER_FLUCHT_M)
                    if not any(r.contains(Point(ei, ni)) for r in zurueck):
                        hd = dach.hoehe_an(ei, ni)
                hw = krone.hoehe_an(*nach_innen(umriss, s, e, n)) if (dach and krone) else None
                if hw is not None and (hd is None or hw > hd):
                    mit_bruestung += 1
                    hd = hw
                z.append(hd)
            zz = [v for v in z if v is not None]
            kurz = s.length < MIN_SEITE_M
            seite = Seite(nr=i, wkt=s.wkt, laenge=_r(s.length, 3), dach_min=_r(min(zz)) if zz else None,
                          dach_max=_r(max(zz)) if zz else None,
                          giebelseitig=None if (kurz or len(zz) < 2) else (max(zz) - min(zz) >= GIEBEL_MIN_ANSTIEG_M))
            if len(zz) < len(z):
                bk.hinweise.append(f"Seite {i}: an {len(z) - len(zz)} von {len(z)} Punkten kein Dach über der Fassadenflucht")
            best = None
            for (e, n), h in zip(pts, z):
                if h is None:
                    continue
                t = terrain.hoehe(e, n)
                if best is None or h - t > best[0]:
                    best = (h - t, [e, n, h], t)
            if best:
                seite.hoehe_ueber_terrain, seite.punkt, seite.terrain = _r(best[0]), [_r(v, 3) for v in best[1]], _r(best[2], 3)
            if parzelle is not None:
                seite.grenzabstand = 0.0 if not parzelle.contains(s) else _r(s.distance(parzelle.exterior), 3)
            bk.seiten.append(seite)
        if mit_bruestung:
            bk.hinweise.append(f"an {mit_bruestung} Messpunkten liegt die Krone einer Aussenwand (Brüstung/Attika) über dem Dach und zählt")
        trauf = [s for s in bk.seiten if s.giebelseitig is False and s.hoehe_ueber_terrain is not None]
        giebel = [s for s in bk.seiten if s.giebelseitig and s.hoehe_ueber_terrain is not None]
        bk.steildach = bool(giebel)
        if trauf:
            m = max(trauf, key=lambda s: s.hoehe_ueber_terrain)
            bk.fassadenhoehe, bk.fassadenhoehe_seite = m.hoehe_ueber_terrain, m.nr
        elif dach:
            bk.hinweise.append("keine traufseitige Seite gefunden (alle Seiten giebelseitig oder ohne Dach)")
        if giebel:
            bk.fassadenhoehe_giebel = max(s.hoehe_ueber_terrain for s in giebel)
        # --- Gesamthöhe (IVHB 5.1, rule Projektteam 19.11.): highest point of the roof construction minus the lowest terrain point
        # under the highest part of the roof (ridge line, high edge, or the whole flat roof)
        if dach:
            art, geom, pts = hoechster_teil(dach_ges, abstand)
            oben = [(dach_ges.hoehe_an(e, n), e, n) for e, n in pts]
            oben = [o for o in oben if o[0] is not None]
            if oben:
                z, ez, nz_ = max(oben)
                tief = min(((terrain.hoehe(e, n), e, n) for _, e, n in oben))
                bk.gesamthoehe = _r(z - tief[0])
                bk.gesamthoehe_punkt = [_r(ez, 3), _r(nz_, 3), _r(z, 3)]
                bk.gesamthoehe_terrain = _r(tief[0], 3)
                bk.gesamthoehe_terrain_punkt = [_r(tief[1], 3), _r(tief[2], 3), _r(tief[0], 3)]
                bk.gesamthoehe_bezug, bk.gesamthoehe_bezug_wkt = art, geom.wkt
                if not terrain.deckt(geom.buffer(0.01)):
                    bk.hinweise.append(f"Gesamthöhe: das Terrain deckt die {art} nicht ab; ausserhalb gilt der nächste Terrainpunkt")
        # --- Kniestock: highest roof cut on the eaves sides minus the Dachgeschoss floor slab (pitched roofs only)
        if trauf and bk.steildach:
            oben = max(s.dach_max for s in trauf)
            boeden = []
            for nz in modell.von_typ("IfcSlab"):
                if nz.predefined not in ("FLOOR", "BASESLAB", None, "NOTDEFINED", "USERDEFINED"):
                    continue
                if not umriss.buffer(0.5).contains(Point(nz.V[:, :2].mean(0))):
                    continue
                top = float(nz.V[:, 2].max())
                if top <= oben - KNIESTOCK_MIN_ABSTAND_M:
                    boeden.append((top, nz.gid))
            if boeden:
                top, bk.kniestock_platte = max(boeden)
                bk.kniestock_boden, bk.kniestock_oben = _r(top), _r(oben)
                bk.kniestock = _r(oben - top)
            else:
                bk.hinweise.append("Kniestock: keine Geschossplatte unter der Traufe gefunden")
        for ring in innen:
            if not umriss.buffer(0.01).contains(ring):
                continue
            kr = [float(w.V[:, 2].max()) for w in waende if ring.buffer(0.3).contains(Point(w.V[:, :2].mean(0)))]
            bk.attika.append({"wkt": ring.wkt, "rueckversatz_min": _r(umriss.exterior.distance(ring.exterior), 3),
                              "krone": _r(max(kr)) if kr else None})
            bk.hinweise.append(f"zurückversetzter Ring (Attika?) {_r(umriss.exterior.distance(ring.exterior), 2)} m hinter der Flucht,"
                               f" Krone {_r(max(kr), 2) if kr else '?'}: nicht in der Fassadenhöhe, § 280 Abs. 2 PBG gesondert prüfen")
        if parzelle is not None:
            bk.grenzabstand = 0.0 if not parzelle.contains(umriss) else _r(umriss.exterior.distance(parzelle.exterior), 3)
        if bk.gesamthoehe is not None:
            grenze = KLEINBAUTE_MAX_HOEHE_SCHRAEG_M if bk.steildach else KLEINBAUTE_MAX_HOEHE_FLACH_M
            bk.kleinbaute_kandidat = bool(umriss.area <= KLEINBAUTE_MAX_GRUNDFLAECHE_M2 and bk.gesamthoehe <= grenze)
            if bk.kleinbaute_kandidat:
                nah = any(o is not umriss and o.distance(umriss) <= ANBAUTE_ABSTAND_M for o, _ in koerper)
                bk.kleinbaute_art = "Anbaute" if nah else "Kleinbaute"
                bk.hinweise.append(f"{bk.kleinbaute_art}-Kandidat (§ 2a ABV: {_r(umriss.area, 1)} m² <= 50 m², Gesamthöhe"
                                   f" {_r(bk.gesamthoehe, 2)} m <= {grenze} m); Nutzung nicht prüfbar (DECISIONS 42)")
        out.append(bk)
    return out
