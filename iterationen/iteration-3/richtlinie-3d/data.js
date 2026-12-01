// Erzeugt von build_data.py, nicht von Hand ändern.
window.RICHTLINIE = {
 "ids": {
  "titel": "IFC Mapping Harmonisierter Begriffe des Baugesetzes (v3)",
  "version": "3",
  "datum": "2026-11-25",
  "datei": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<ids:ids xmlns:ids=\"http://standards.buildingsmart.org/IDS\" xmlns:xs=\"http://www.w3.org/2001/XMLSchema\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\" xsi:schemaLocation=\"http://standards.buildingsmart.org/IDS http://standards.buildingsmart.org/IDS/1.0/ids.xsd\">\n  <ids:info>\n    <ids:title>IFC Mapping Harmonisierter Begriffe des Baugesetzes (v3)</ids:title>\n    <ids:version>3</ids:version>\n    <ids:description>Prüft, ob die für die Baugesetz-Prüfung (Vollgeschosse, Ausnützungsziffer nach SIA 416, lichte Höhe, Aussenwände, Gesamthöhe, Georeferenzierung) benötigten IFC-Elemente, Property Sets und Attribute im Modell vorhanden sind. Grundlage: Modellierungsrichtlinie IFC (Entwurf, Kapitel 3). Grenzwerte sind gemeindeabhängig und werden hier NICHT geprüft, nur die Datenverfügbarkeit.</ids:description>\n    <ids:author>(E-Mail entfernt)</ids:author>\n    <ids:date>2026-11-25</ids:date>\n    <ids:purpose>Datenqualitätsprüfung für die automatisierte Baugesuchsprüfung</ids:purpose>\n    <ids:milestone>Baugesuch</ids:milestone>\n  </ids:info>\n  <ids:specifications>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"01 Geschosse erstellen\" identifier=\"BG-01\" description=\"Vollgeschosse: Jedes Geschoss (IfcBuildingStorey) trägt die Angabe des Geschosstyps. Mindestens ein Geschoss muss vorhanden sein.\" instructions=\"CustomPset_Geschosstyp.Geschosstyp als Text: Vollgeschoss, Dachgeschoss, Attikageschoss oder Untergeschoss.\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCBUILDINGSTOREY</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:property dataType=\"IFCLABEL\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>CustomPset_Geschosstyp</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>Geschosstyp</ids:simpleValue>\n          </ids:baseName>\n          <ids:value>\n            <xs:restriction base=\"xs:string\">\n              <xs:enumeration value=\"Vollgeschoss\"/>\n              <xs:enumeration value=\"Dachgeschoss\"/>\n              <xs:enumeration value=\"Attikageschoss\"/>\n              <xs:enumeration value=\"Untergeschoss\"/>\n            </xs:restriction>\n          </ids:value>\n        </ids:property>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"02 Räume erstellen\" identifier=\"BG-02\" description=\"Ausnützungsziffer und lichte Höhe: Jeder Raum (IfcSpace) ist nach SIA 416 klassifiziert und hat Bruttofläche, lichte Höhe und einen Belegungstyp.\" instructions=\"Klassifikation «SIA 416» am Raum (IfcClassificationReference): HNF, NNF, VF, FF, KFT oder KFN. GrossFloorArea und FinishCeilingHeight in Qto_SpaceBaseQuantities, Einheit Meter bzw. Quadratmeter. Belegungstyp als Pset_SpaceOccupancyRequirements.OccupancyType (Text). Beim IFC-Export Beziehungen zwischen Räumen und Wänden einschalten (wird vom IDS nicht geprüft).\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCSPACE</ids:simpleValue>\n          </ids:name>\n          <ids:predefinedType>\n            <ids:simpleValue>NOTDEFINED</ids:simpleValue>\n          </ids:predefinedType>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:property dataType=\"IFCAREAMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_SpaceBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>GrossFloorArea</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCLABEL\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Pset_SpaceOccupancyRequirements</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>OccupancyType</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:classification cardinality=\"required\">\n          <ids:value>\n            <xs:restriction base=\"xs:string\">\n              <xs:enumeration value=\"HNF\"/>\n              <xs:enumeration value=\"NNF\"/>\n              <xs:enumeration value=\"VF\"/>\n              <xs:enumeration value=\"FF\"/>\n              <xs:enumeration value=\"KFT\"/>\n              <xs:enumeration value=\"KFN\"/>\n            </xs:restriction>\n          </ids:value>\n          <ids:system>\n            <ids:simpleValue>SIA 416</ids:simpleValue>\n          </ids:system>\n        </ids:classification>\n        <ids:property dataType=\"IFCLENGTHMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_SpaceBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>FinishCeilingHeight</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"03 Wände: Aussenwand ja/nein und Basismengen\" identifier=\"BG-03\" description=\"Ausnützungsziffer: Jede Wand (IfcWall) gibt an, ob sie eine Aussenwand ist (IsExternal als Boolean), und hat Basismengen (Länge, Breite, Höhe, Grundrissfläche, Seitenfläche, Volumen).\" instructions=\"Pset_WallCommon.IsExternal, TRUE oder FALSE (Revit exportiert die Eigenschaft aus der Funktion der Wand). Qto_WallBaseQuantities: Length, Width, Height, GrossFootPrintArea, NetSideArea, NetVolume; Länge, Breite, Höhe, Fläche und Volumen liest der Export aus Revit, die Grundrissfläche (horizontale Querschnittsfläche = Länge mal Breite) füllt das Add-in beim Export.\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCWALL</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:property dataType=\"IFCBOOLEAN\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Pset_WallCommon</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>IsExternal</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCLENGTHMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_WallBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>Length</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCLENGTHMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_WallBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>Width</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCLENGTHMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_WallBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>Height</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCAREAMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_WallBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>GrossFootPrintArea</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCAREAMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_WallBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>NetSideArea</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n        <ids:property dataType=\"IFCVOLUMEMEASURE\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Qto_WallBaseQuantities</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>NetVolume</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"04 Dach als tragendes Element\" identifier=\"BG-04\" description=\"Gesamthöhe: Die Eigenschaft CustomPset_Dach.LoadBearing kommt im Modell mindestens einmal mit dem Wert TRUE an einem IfcSlab oder IfcBeam vor. Die Richtlinie verlangt sie an jedem Balken; das IDS prüft nur das einmalige Vorhandensein.\" instructions=\"CustomPset_Dach.LoadBearing an jedem Balken setzen, mindestens einmal TRUE. Die Gesamthöhe wird daraus ermittelt, der Grenzwert ist gemeindeabhängig und wird hier nicht geprüft.\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <xs:restriction base=\"xs:string\">\n              <xs:enumeration value=\"IFCSLAB\"/>\n              <xs:enumeration value=\"IFCBEAM\"/>\n            </xs:restriction>\n          </ids:name>\n        </ids:entity>\n        <ids:property dataType=\"IFCBOOLEAN\">\n          <ids:propertySet>\n            <ids:simpleValue>CustomPset_Dach</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>LoadBearing</ids:simpleValue>\n          </ids:baseName>\n          <ids:value>\n            <ids:simpleValue>true</ids:simpleValue>\n          </ids:value>\n        </ids:property>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:property dataType=\"IFCBOOLEAN\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>CustomPset_Dach</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>LoadBearing</ids:simpleValue>\n          </ids:baseName>\n          <ids:value>\n            <ids:simpleValue>true</ids:simpleValue>\n          </ids:value>\n        </ids:property>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"05 Georeferenzierung: Lage\" identifier=\"BG-05\" description=\"Das Modell ist in Landeskoordinaten LV95 georeferenziert: Es gibt eine IfcMapConversion mit Eastings, Northings und OrthogonalHeight.\" instructions=\"Projektposition in LV95 setzen; beim Export die Georeferenz (IfcMapConversion) mitschreiben.\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCMAPCONVERSION</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>Eastings</ids:simpleValue>\n          </ids:name>\n        </ids:attribute>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>Northings</ids:simpleValue>\n          </ids:name>\n        </ids:attribute>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>OrthogonalHeight</ids:simpleValue>\n          </ids:name>\n        </ids:attribute>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"06 Georeferenzierung: Koordinatensystem\" identifier=\"BG-06\" description=\"Das Zielsystem ist LV95: Es gibt ein IfcProjectedCRS mit dem Namen EPSG:2056.\" instructions=\"Koordinatensystem EPSG:2056 (LV95) setzen.\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCPROJECTEDCRS</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>Name</ids:simpleValue>\n          </ids:name>\n          <ids:value>\n            <ids:simpleValue>EPSG:2056</ids:simpleValue>\n          </ids:value>\n        </ids:attribute>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"07 Vorhangfassade: Aussenwand ja/nein\" identifier=\"BG-07\" description=\"Ausnützungsziffer und Fassade: Jede Vorhangfassade (IfcCurtainWall) gibt an, ob sie eine Aussenwand ist (IsExternal als Boolean). Gilt nur, wenn das Modell Vorhangfassaden hat.\" instructions=\"Pset_CurtainWallCommon.IsExternal an jeder Vorhangfassade, TRUE oder FALSE.\">\n      <ids:applicability minOccurs=\"0\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCCURTAINWALL</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:property dataType=\"IFCBOOLEAN\" cardinality=\"required\">\n          <ids:propertySet>\n            <ids:simpleValue>Pset_CurtainWallCommon</ids:simpleValue>\n          </ids:propertySet>\n          <ids:baseName>\n            <ids:simpleValue>IsExternal</ids:simpleValue>\n          </ids:baseName>\n        </ids:property>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"08 Fenster: Wand, Geschoss, Breite, Höhe\" identifier=\"BG-08\" description=\"Hauptwohnseite nach Fenstern: Jedes Fenster (IfcWindow) füllt eine Öffnung in seiner Wand, liegt in einem Geschoss und hat Breite und Höhe. Gilt nur, wenn das Modell Fenster hat.\" instructions=\"Jedes IfcWindow sitzt über eine Öffnung (IfcRelFillsElement, IfcRelVoidsElement) in einer IfcWall, liegt direkt im Geschoss (IfcRelContainedInSpatialStructure) und hat OverallWidth und OverallHeight.\">\n      <ids:applicability minOccurs=\"0\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCWINDOW</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:partOf relation=\"IFCRELVOIDSELEMENT IFCRELFILLSELEMENT\" cardinality=\"required\">\n          <ids:entity>\n            <ids:name>\n              <ids:simpleValue>IFCWALL</ids:simpleValue>\n            </ids:name>\n          </ids:entity>\n        </ids:partOf>\n        <ids:partOf relation=\"IFCRELCONTAINEDINSPATIALSTRUCTURE\" cardinality=\"required\">\n          <ids:entity>\n            <ids:name>\n              <ids:simpleValue>IFCBUILDINGSTOREY</ids:simpleValue>\n            </ids:name>\n          </ids:entity>\n        </ids:partOf>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>OverallWidth</ids:simpleValue>\n          </ids:name>\n        </ids:attribute>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>OverallHeight</ids:simpleValue>\n          </ids:name>\n        </ids:attribute>\n      </ids:requirements>\n    </ids:specification>\n    <ids:specification ifcVersion=\"IFC4 IFC4X3_ADD2\" name=\"09 Gebäude\" identifier=\"BG-09\" description=\"Jedes Gebäude (IfcBuilding) hat einen Namen, zum Beispiel Haupthaus oder Garage. Ein freistehender Nebenbau ist ein eigenes IfcBuilding; ein Anbau darf im Hauptgebäude liegen. Dass ein Bau freistehend ist, prüft das IDS nicht.\" instructions=\"Je Gebäude ein IfcBuilding mit Name, z.B. Haupthaus, Garage. Freistehende Nebenbauten als eigenes IfcBuilding.\">\n      <ids:applicability minOccurs=\"1\" maxOccurs=\"unbounded\">\n        <ids:entity>\n          <ids:name>\n            <ids:simpleValue>IFCBUILDING</ids:simpleValue>\n          </ids:name>\n        </ids:entity>\n      </ids:applicability>\n      <ids:requirements>\n        <ids:attribute cardinality=\"required\">\n          <ids:name>\n            <ids:simpleValue>Name</ids:simpleValue>\n          </ids:name>\n        </ids:attribute>\n      </ids:requirements>\n    </ids:specification>\n  </ids:specifications>\n</ids:ids>\n",
  "dateiname": "IFC Mapping Harmonisierter Begriffe des Baugesetzes_v3.ids"
 },
 "specs": [
  {
   "id": "BG-01",
   "name": "01 Geschosse erstellen",
   "beschreibung": "Vollgeschosse: Jedes Geschoss (IfcBuildingStorey) trägt die Angabe des Geschosstyps. Mindestens ein Geschoss muss vorhanden sein.",
   "anleitung": "CustomPset_Geschosstyp.Geschosstyp als Text: Vollgeschoss, Dachgeschoss, Attikageschoss oder Untergeschoss.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCBUILDINGSTOREY"
    }
   ],
   "verlangt": [
    {
     "typ": "property",
     "pflicht": true,
     "pset": "CustomPset_Geschosstyp",
     "name": "Geschosstyp",
     "datentyp": "IFCLABEL",
     "wert": [
      "Vollgeschoss",
      "Dachgeschoss",
      "Attikageschoss",
      "Untergeschoss"
     ]
    }
   ],
   "titel": "Geschoss",
   "kapitel": "3.1",
   "zweck": "Vollgeschosse zählen",
   "klasse": "IfcBuildingStorey",
   "text": "Jedes Geschoss trägt genau einen der vier Geschosstypen: Vollgeschoss, Dachgeschoss, Attikageschoss oder Untergeschoss.",
   "nichtGeprueft": "Ob mindestens ein Geschoss «Vollgeschoss» ist, prüft das IDS nicht."
  },
  {
   "id": "BG-02",
   "name": "02 Räume erstellen",
   "beschreibung": "Ausnützungsziffer und lichte Höhe: Jeder Raum (IfcSpace) ist nach SIA 416 klassifiziert und hat Bruttofläche, lichte Höhe und einen Belegungstyp.",
   "anleitung": "Klassifikation «SIA 416» am Raum (IfcClassificationReference): HNF, NNF, VF, FF, KFT oder KFN. GrossFloorArea und FinishCeilingHeight in Qto_SpaceBaseQuantities, Einheit Meter bzw. Quadratmeter. Belegungstyp als Pset_SpaceOccupancyRequirements.OccupancyType (Text). Beim IFC-Export Beziehungen zwischen Räumen und Wänden einschalten (wird vom IDS nicht geprüft).",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCSPACE",
     "predefinedType": "NOTDEFINED"
    }
   ],
   "verlangt": [
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_SpaceBaseQuantities",
     "name": "GrossFloorArea",
     "datentyp": "IFCAREAMEASURE",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Pset_SpaceOccupancyRequirements",
     "name": "OccupancyType",
     "datentyp": "IFCLABEL",
     "wert": null
    },
    {
     "typ": "classification",
     "pflicht": true,
     "system": "SIA 416",
     "wert": [
      "HNF",
      "NNF",
      "VF",
      "FF",
      "KFT",
      "KFN"
     ]
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_SpaceBaseQuantities",
     "name": "FinishCeilingHeight",
     "datentyp": "IFCLENGTHMEASURE",
     "wert": null
    }
   ],
   "titel": "Raum",
   "kapitel": "3.2",
   "zweck": "Ausnützungsziffer (Bruttofläche, Raumtyp), lichte Höhe",
   "klasse": "IfcSpace (NOTDEFINED)",
   "text": "Jeder Raum ist nach SIA 416 klassifiziert und hat Bruttofläche, lichte Höhe und einen Belegungstyp. Räume müssen im Modell wirklich als Räume angelegt und platziert sein.",
   "sia416": [
    {
     "code": "HNF",
     "name": "Hauptnutzfläche",
     "gruppe": "NGF · Nutzfläche NF"
    },
    {
     "code": "NNF",
     "name": "Nebennutzfläche",
     "gruppe": "NGF · Nutzfläche NF"
    },
    {
     "code": "VF",
     "name": "Verkehrsfläche",
     "gruppe": "NGF"
    },
    {
     "code": "FF",
     "name": "Funktionsfläche",
     "gruppe": "NGF"
    },
    {
     "code": "KFT",
     "name": "Konstruktionsfläche tragend",
     "gruppe": "KF"
    },
    {
     "code": "KFN",
     "name": "Konstruktionsfläche nichttragend",
     "gruppe": "KF"
    }
   ],
   "nichtGeprueft": "Die Beziehung zwischen Räumen und Wänden und ob ein Raum zu Recht als HNF eingestuft ist.",
   "hinweise": [
    "Der Raumtyp steht als Klassifikation «SIA 416» am Raum (IfcClassificationReference), nicht als Eigenschaftssatz. Die Kennung HNF, NNF, VF, FF, KFT oder KFN steht in Identification.",
    "Der Belegungstyp (Wohnen, Büro, Gewerbe usw.) steht als Pset_SpaceOccupancyRequirements.OccupancyType am Raum. Das IDS verlangt nur, dass er vorhanden ist, nicht einen bestimmten Wert.",
    "Vorgeschlagene Werte (Entwurf): WOHNEN, WOHNEN_ARBEITSRAUM, WOHNEN_BETRIEB, WOHNEN_HEIM, BUERO, VERKAUF, GASTRO, BEHERBERGUNG, GEWERBE_NICHT_STOEREND, GEWERBE_MAESSIG_STOEREND, GEWERBE_STARK_STOEREND, LAGER_LOGISTIK, LANDWIRTSCHAFT, OEFFENTLICH, FREIZEIT_SPORT_KULTUR, SEXGEWERBE, NEBENNUTZUNG.",
    "Räume müssen platziert und umschlossen sein (Fläche grösser 0); sonst fehlen sie im IFC.",
    "Die Beziehung zwischen Räumen und Wänden (Raumbegrenzungen) soll im IFC stehen; das IDS prüft sie nicht."
   ]
  },
  {
   "id": "BG-03",
   "name": "03 Wände: Aussenwand ja/nein und Basismengen",
   "beschreibung": "Ausnützungsziffer: Jede Wand (IfcWall) gibt an, ob sie eine Aussenwand ist (IsExternal als Boolean), und hat Basismengen (Länge, Breite, Höhe, Grundrissfläche, Seitenfläche, Volumen).",
   "anleitung": "Pset_WallCommon.IsExternal, TRUE oder FALSE (Revit exportiert die Eigenschaft aus der Funktion der Wand). Qto_WallBaseQuantities: Length, Width, Height, GrossFootPrintArea, NetSideArea, NetVolume; Länge, Breite, Höhe, Fläche und Volumen liest der Export aus Revit, die Grundrissfläche (horizontale Querschnittsfläche = Länge mal Breite) füllt das Add-in beim Export.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCWALL"
    }
   ],
   "verlangt": [
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Pset_WallCommon",
     "name": "IsExternal",
     "datentyp": "IFCBOOLEAN",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_WallBaseQuantities",
     "name": "Length",
     "datentyp": "IFCLENGTHMEASURE",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_WallBaseQuantities",
     "name": "Width",
     "datentyp": "IFCLENGTHMEASURE",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_WallBaseQuantities",
     "name": "Height",
     "datentyp": "IFCLENGTHMEASURE",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_WallBaseQuantities",
     "name": "GrossFootPrintArea",
     "datentyp": "IFCAREAMEASURE",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_WallBaseQuantities",
     "name": "NetSideArea",
     "datentyp": "IFCAREAMEASURE",
     "wert": null
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Qto_WallBaseQuantities",
     "name": "NetVolume",
     "datentyp": "IFCVOLUMEMEASURE",
     "wert": null
    }
   ],
   "titel": "Wand",
   "kapitel": "3.3",
   "zweck": "Ausnützungsziffer (Aussenwand ja/nein), Wandmengen",
   "klasse": "IfcWall",
   "text": "Jede Wand gibt an, ob sie eine Aussenwand ist (IsExternal als Boolean), und hat Basismengen: Länge, Breite, Höhe, Grundrissfläche, Seitenfläche und Volumen. Das gilt für Aussen- und Innenwände.",
   "nichtGeprueft": "Ob die Einstufung stimmt (eine Innenwand als Aussenwand markiert) und ob die Mengen richtig sind.",
   "hinweise": [
    "IsExternal steht in Pset_WallCommon und gilt für Aussen- und Innenwände (TRUE oder FALSE).",
    "Die sechs Basismengen stehen in Qto_WallBaseQuantities: Length, Width, Height, GrossFootPrintArea, NetSideArea und NetVolume."
   ]
  },
  {
   "id": "BG-04",
   "name": "04 Dach als tragendes Element",
   "beschreibung": "Gesamthöhe: Die Eigenschaft CustomPset_Dach.LoadBearing kommt im Modell mindestens einmal mit dem Wert TRUE an einem IfcSlab oder IfcBeam vor. Die Richtlinie verlangt sie an jedem Balken; das IDS prüft nur das einmalige Vorhandensein.",
   "anleitung": "CustomPset_Dach.LoadBearing an jedem Balken setzen, mindestens einmal TRUE. Die Gesamthöhe wird daraus ermittelt, der Grenzwert ist gemeindeabhängig und wird hier nicht geprüft.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": [
      "IFCSLAB",
      "IFCBEAM"
     ]
    },
    {
     "typ": "property",
     "pflicht": true,
     "pset": "CustomPset_Dach",
     "name": "LoadBearing",
     "datentyp": "IFCBOOLEAN",
     "wert": "true"
    }
   ],
   "verlangt": [
    {
     "typ": "property",
     "pflicht": true,
     "pset": "CustomPset_Dach",
     "name": "LoadBearing",
     "datentyp": "IFCBOOLEAN",
     "wert": "true"
    }
   ],
   "titel": "Dach (tragend)",
   "kapitel": "3.4",
   "zweck": "Gesamthöhe",
   "klasse": "IfcSlab / IfcBeam",
   "text": "Das Dach bildet die obere Gebäudebegrenzung, aus ihm wird die Gesamthöhe ermittelt. Es ist entweder aus einem Slab (IfcSlab) oder aus einzelnen Elementen (IfcBeam) modelliert. Jedes tragende Dachelement trägt die Eigenschaft LoadBearing. Das IDS prüft nur, dass sie mindestens einmal mit dem Wert TRUE im Modell vorkommt.",
   "nichtGeprueft": "Ob wirklich jedes tragende Dachelement LoadBearing trägt.",
   "hinweise": [
    "Das Dach ist entweder aus einem Slab (IfcSlab, PredefinedType ROOF) oder aus einzelnen Elementen (IfcBeam) mit Geometrie modelliert; ein Dach nur als IfcRoof ohne Geometrie genügt nicht.",
    "Die Eigenschaft LoadBearing steht in CustomPset_Dach an jedem Dachelement, also am Slab beziehungsweise an jedem einzelnen Element (TRUE oder FALSE).",
    "Bei mehrschichtigen Dächern sind die Schichten je nach Eigenschaft tragend oder nicht tragend einzeln zu modellieren. IFC liest die Eigenschaft LoadBearing nur je Element aus, nicht je Schicht."
   ]
  },
  {
   "id": "BG-05",
   "name": "05 Georeferenzierung: Lage",
   "beschreibung": "Das Modell ist in Landeskoordinaten LV95 georeferenziert: Es gibt eine IfcMapConversion mit Eastings, Northings und OrthogonalHeight.",
   "anleitung": "Projektposition in LV95 setzen; beim Export die Georeferenz (IfcMapConversion) mitschreiben.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCMAPCONVERSION"
    }
   ],
   "verlangt": [
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "Eastings",
     "wert": null
    },
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "Northings",
     "wert": null
    },
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "OrthogonalHeight",
     "wert": null
    }
   ],
   "titel": "Georeferenzierung: Lage",
   "kapitel": "3.5",
   "zweck": "Lage in Landeskoordinaten",
   "klasse": "IfcMapConversion",
   "text": "Das Modell ist in Landeskoordinaten LV95 georeferenziert, damit Parzelle, Zone, Nachbarn und Terrain am richtigen Ort liegen. Das IDS prüft nur, dass die Angaben vorhanden sind, nicht ihre Werte.",
   "nichtGeprueft": "Ob die Koordinaten am richtigen Ort liegen: das IDS prüft nur, dass IfcMapConversion vorhanden ist, nicht die Werte.",
   "hinweise": [
    "Die Georeferenz kommt aus der Projektposition des Modells, nicht aus einem Bauteil. Eastings, Northings und OrthogonalHeight in IfcMapConversion müssen die LV95-Werte der Projektposition enthalten, nicht 0.",
    "Das IDS prüft nur, dass IfcMapConversion und IfcProjectedCRS vorhanden sind. Ob die Werte stimmen, muss man selbst kontrollieren, zum Beispiel an der Lage der Parzelle."
   ]
  },
  {
   "id": "BG-06",
   "name": "06 Georeferenzierung: Koordinatensystem",
   "beschreibung": "Das Zielsystem ist LV95: Es gibt ein IfcProjectedCRS mit dem Namen EPSG:2056.",
   "anleitung": "Koordinatensystem EPSG:2056 (LV95) setzen.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCPROJECTEDCRS"
    }
   ],
   "verlangt": [
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "Name",
     "wert": "EPSG:2056"
    }
   ],
   "titel": "Georeferenzierung: Koordinatensystem",
   "kapitel": "3.5",
   "zweck": "Zielsystem LV95",
   "klasse": "IfcProjectedCRS",
   "text": "Das Zielsystem ist LV95 (EPSG:2056).",
   "nichtGeprueft": ""
  },
  {
   "id": "BG-07",
   "name": "07 Vorhangfassade: Aussenwand ja/nein",
   "beschreibung": "Ausnützungsziffer und Fassade: Jede Vorhangfassade (IfcCurtainWall) gibt an, ob sie eine Aussenwand ist (IsExternal als Boolean). Gilt nur, wenn das Modell Vorhangfassaden hat.",
   "anleitung": "Pset_CurtainWallCommon.IsExternal an jeder Vorhangfassade, TRUE oder FALSE.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "0",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCCURTAINWALL"
    }
   ],
   "verlangt": [
    {
     "typ": "property",
     "pflicht": true,
     "pset": "Pset_CurtainWallCommon",
     "name": "IsExternal",
     "datentyp": "IFCBOOLEAN",
     "wert": null
    }
   ],
   "titel": "Vorhangfassade",
   "kapitel": "3.6",
   "zweck": "Glasfassade wie Aussenwand: Fassadenflucht und Ausnützungsziffer",
   "klasse": "IfcCurtainWall",
   "text": "Jede Vorhangfassade gibt an, ob sie eine Aussenwand ist. Die Anforderung gilt nur, wenn das Modell Vorhangfassaden enthält.",
   "nichtGeprueft": ""
  },
  {
   "id": "BG-08",
   "name": "08 Fenster: Wand, Geschoss, Breite, Höhe",
   "beschreibung": "Hauptwohnseite nach Fenstern: Jedes Fenster (IfcWindow) füllt eine Öffnung in seiner Wand, liegt in einem Geschoss und hat Breite und Höhe. Gilt nur, wenn das Modell Fenster hat.",
   "anleitung": "Jedes IfcWindow sitzt über eine Öffnung (IfcRelFillsElement, IfcRelVoidsElement) in einer IfcWall, liegt direkt im Geschoss (IfcRelContainedInSpatialStructure) und hat OverallWidth und OverallHeight.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "0",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCWINDOW"
    }
   ],
   "verlangt": [
    {
     "typ": "partOf",
     "pflicht": true,
     "relation": "IFCRELVOIDSELEMENT IFCRELFILLSELEMENT",
     "name": "IFCWALL"
    },
    {
     "typ": "partOf",
     "pflicht": true,
     "relation": "IFCRELCONTAINEDINSPATIALSTRUCTURE",
     "name": "IFCBUILDINGSTOREY"
    },
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "OverallWidth",
     "wert": null
    },
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "OverallHeight",
     "wert": null
    }
   ],
   "titel": "Fenster",
   "kapitel": "3.7",
   "zweck": "Hauptwohnseite nach Fenstern (Fensterfläche je Seite)",
   "klasse": "IfcWindow",
   "text": "Jedes Fenster sitzt über eine Öffnung in einer Wand, ist einem Geschoss zugeordnet und hat Breite und Höhe. Die Anforderung gilt nur, wenn das Modell Fenster enthält.",
   "nichtGeprueft": "",
   "hinweise": [
    "Das Fenster sitzt in einer Wand (über eine Öffnung) und steht nicht frei im Raum."
   ]
  },
  {
   "id": "BG-09",
   "name": "09 Gebäude",
   "beschreibung": "Jedes Gebäude (IfcBuilding) hat einen Namen, zum Beispiel Haupthaus oder Garage. Ein freistehender Nebenbau ist ein eigenes IfcBuilding; ein Anbau darf im Hauptgebäude liegen. Dass ein Bau freistehend ist, prüft das IDS nicht.",
   "anleitung": "Je Gebäude ein IfcBuilding mit Name, z.B. Haupthaus, Garage. Freistehende Nebenbauten als eigenes IfcBuilding.",
   "ifc": "IFC4 IFC4X3_ADD2",
   "minOccurs": "1",
   "gilt": [
    {
     "typ": "entity",
     "pflicht": true,
     "name": "IFCBUILDING"
    }
   ],
   "verlangt": [
    {
     "typ": "attribute",
     "pflicht": true,
     "name": "Name",
     "wert": null
    }
   ],
   "titel": "Gebäude",
   "kapitel": "3.8",
   "zweck": "Gebäude eindeutig unterscheiden",
   "klasse": "IfcBuilding",
   "text": "Jedes Gebäude hat einen Namen, zum Beispiel Haupthaus oder Garage. Ein freistehender Nebenbau ist ein eigenes Gebäude; ein Anbau darf im Hauptgebäude liegen.",
   "nichtGeprueft": "Ob ein Bau freistehend ist."
  }
 ],
 "exportEinstellungen": [
  [
   "IFC-Version",
   "IFC4.3 (IFC4X3_ADD2); IFC4 ist nach dem IDS ebenfalls zulässig, IFC2x3 nicht"
  ],
  [
   "Umfang",
   "Das ganze Modell exportieren, nicht nur eine Ansicht; Räume müssen mitexportiert werden"
  ],
  [
   "Raumbegrenzungen",
   "einschalten, damit die Beziehung zwischen Räumen und Wänden im IFC steht"
  ],
  [
   "Allgemeine Eigenschaftssätze",
   "exportieren (liefern Pset_WallCommon und Pset_CurtainWallCommon mit IsExternal)"
  ],
  [
   "Basismengen",
   "Qto_SpaceBaseQuantities (Räume) und Qto_WallBaseQuantities (Wände) müssen im IFC stehen. Schreibt die Software sie nicht selbst, aus eigenen Eigenschaften zuordnen."
  ],
  [
   "Eigene Eigenschaftssätze",
   "CustomPset_Geschosstyp (Geschosstyp), CustomPset_Dach (LoadBearing) und Pset_SpaceOccupancyRequirements (OccupancyType) exportieren"
  ],
  [
   "Klassifikation",
   "Raumtyp als Klassifikation «SIA 416» exportieren (IfcClassificationReference mit der Kennung HNF, NNF, VF, FF, KFT oder KFN)"
  ],
  [
   "Georeferenzierung",
   "Koordinatenbasis so wählen, dass IfcMapConversion die LV95-Werte der Projektposition enthält (nicht 0) und IfcProjectedCRS «EPSG:2056» lautet"
  ],
  [
   "Dächer",
   "als IfcSlab (PredefinedType ROOF) oder IfcBeam mit Geometrie exportieren, nicht als IfcRoof ohne Geometrie"
  ]
 ],
 "checkliste": [
  "IFC4.3 (oder IFC4) aus dem nativen Modell exportiert, ganzes Modell, Raumbegrenzungen eingeschaltet",
  "Hierarchie Projekt, Grundstück, Gebäude, Geschoss, Raum vorhanden",
  "Jedes Geschoss (IfcBuildingStorey) mit Geschosstyp",
  "Jeder Raum (IfcSpace) mit GrossFloorArea, FinishCeilingHeight, Klassifikation «SIA 416» und Belegungstyp (OccupancyType)",
  "Jede Wand (IfcWall) mit IsExternal und den Basismengen (Qto_WallBaseQuantities)",
  "Dach entweder aus einem Slab oder aus einzelnen Elementen modelliert; jedes Dachelement trägt LoadBearing, mindestens ein IfcSlab oder IfcBeam mit LoadBearing = TRUE im Modell",
  "Modell in LV95 georeferenziert: IfcMapConversion mit Eastings, Northings und OrthogonalHeight (nicht 0) und IfcProjectedCRS «EPSG:2056»",
  "Jede Vorhangfassade (IfcCurtainWall), falls vorhanden, mit IsExternal",
  "Jedes Fenster (IfcWindow), falls vorhanden: sitzt über eine Öffnung in einer Wand, liegt im Geschoss, hat OverallWidth und OverallHeight",
  "Jedes Gebäude (IfcBuilding) mit Name; freistehende Nebenbauten als eigenes Gebäude",
  "IDS-Prüfung durchgeführt, alle neun Spezifikationen bestanden"
 ]
};
